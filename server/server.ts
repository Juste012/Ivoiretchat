import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket, type RawData } from 'ws';
import {
  MAX_MESSAGE_LENGTH,
  TOPIC_IDS,
  type ClientMsg,
  type NoticeCode,
  type ServerMsg,
  type Topic,
} from '../shared/protocol';

/* -------------------------------------------------------------------------- */
/*  Configuration                                                             */
/* -------------------------------------------------------------------------- */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 3001);
const DIST_DIR = path.resolve(__dirname, '../dist');
const TRUST_PROXY = process.env.TRUST_PROXY !== 'false';
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ?? '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const MAX_CONNECTIONS_PER_IP = 5;
const RATE_WINDOW_MS = 3_000;
const RATE_MAX_MESSAGES = 5;
const JOIN_WINDOW_MS = 60_000;
const JOIN_MAX = 12;
const EARLY_SHARE_DELAY_MS = 60_000; // pas de lien / numéro pendant la 1re minute
const REPORT_WINDOW_MS = 10 * 60_000;
const REPORTERS_BEFORE_BAN = 3;
const BAN_MS = 10 * 60_000;

/* -------------------------------------------------------------------------- */
/*  État en mémoire (rien n'est écrit sur disque, aucun message n'est gardé)  */
/* -------------------------------------------------------------------------- */

type State = 'idle' | 'waiting' | 'chatting';

interface Client {
  id: number;
  ws: WebSocket;
  ip: string;
  topic: Topic;
  state: State;
  partner: Client | null;
  blocked: Set<number>;
  matchedAt: number;
  msgTimes: number[];
  joinTimes: number[];
  isAlive: boolean;
}

let nextId = 1;
const clients = new Map<WebSocket, Client>();
let waiting: Client[] = [];
const connectionsPerIp = new Map<string, number>();
const reports = new Map<string, { t: number; by: string }[]>();
const bans = new Map<string, number>();

/* -------------------------------------------------------------------------- */
/*  Utilitaires                                                               */
/* -------------------------------------------------------------------------- */

function send(c: Client, msg: ServerMsg): void {
  if (c.ws.readyState === WebSocket.OPEN) c.ws.send(JSON.stringify(msg));
}

function notice(c: Client, code: NoticeCode, message: string, ref?: string): void {
  send(c, { type: 'notice', code, message, ref });
}

function normalizeIp(ip: string): string {
  return ip.startsWith('::ffff:') ? ip.slice(7) : ip;
}

function getClientIp(req: http.IncomingMessage): string {
  if (TRUST_PROXY) {
    const xff = req.headers['x-forwarded-for'];
    const first = (Array.isArray(xff) ? xff[0] : xff)?.split(',')[0]?.trim();
    if (first) return normalizeIp(first);
  }
  return normalizeIp(req.socket.remoteAddress ?? 'unknown');
}

function isPrivateIp(ip: string): boolean {
  return (
    ip === 'unknown' ||
    ip === '::1' ||
    ip.startsWith('127.') ||
    ip.startsWith('10.') ||
    ip.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ||
    /^f[cd]/i.test(ip) ||
    /^fe80/i.test(ip)
  );
}

const URL_RE =
  /(https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(com|net|org|io|me|ci|fr|co|app|link|xyz|info|biz)\b/i;
const PHONE_RE = /(?:\+?\d[\s.\-]?){8,}/;

function containsLinkOrPhone(text: string): boolean {
  return URL_RE.test(text) || PHONE_RE.test(text);
}

function cleanText(input: string): string {
  // eslint-disable-next-line no-control-regex
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

/* -------------------------------------------------------------------------- */
/*  Compteur de connectés (diffusion limitée à 1 fois / 500 ms)               */
/* -------------------------------------------------------------------------- */

let onlineTimer: NodeJS.Timeout | null = null;
function scheduleOnlineBroadcast(): void {
  if (onlineTimer) return;
  onlineTimer = setTimeout(() => {
    onlineTimer = null;
    const count = clients.size;
    for (const c of clients.values()) send(c, { type: 'online', count });
  }, 500);
}

/* -------------------------------------------------------------------------- */
/*  Appariement                                                               */
/* -------------------------------------------------------------------------- */

function compatible(a: Client, b: Client): boolean {
  if (a === b) return false;
  if (a.blocked.has(b.id) || b.blocked.has(a.id)) return false;
  return a.topic === b.topic || a.topic === 'tout' || b.topic === 'tout';
}

function findMatch(c: Client): Client | null {
  // 1) même ambiance d'abord, 2) n'importe quelle ambiance compatible
  return (
    waiting.find((w) => w.topic === c.topic && compatible(c, w)) ??
    waiting.find((w) => compatible(c, w)) ??
    null
  );
}

function removeFromQueue(c: Client): void {
  waiting = waiting.filter((w) => w !== c);
}

function pair(a: Client, b: Client): void {
  a.partner = b;
  b.partner = a;
  a.state = b.state = 'chatting';
  a.matchedAt = b.matchedAt = Date.now();
  send(a, { type: 'matched' });
  send(b, { type: 'matched' });
}

function enqueue(c: Client): void {
  c.state = 'waiting';
  send(c, { type: 'searching' });
  const match = findMatch(c);
  if (match) {
    removeFromQueue(match);
    pair(c, match);
  } else {
    waiting.push(c);
  }
}

/** Quitte la discussion / la file en cours. Prévient l'autre personne. */
function detach(c: Client): void {
  removeFromQueue(c);
  const p = c.partner;
  if (p) {
    p.partner = null;
    p.state = 'idle';
    send(p, { type: 'partner_left' });
  }
  c.partner = null;
  c.state = 'idle';
}

/* -------------------------------------------------------------------------- */
/*  Modération légère                                                         */
/* -------------------------------------------------------------------------- */

function banUntil(ip: string): number | null {
  const until = bans.get(ip);
  if (!until) return null;
  if (until <= Date.now()) {
    bans.delete(ip);
    return null;
  }
  return until;
}

/** Enregistre un signalement. Retourne la fin du bannissement si le seuil est atteint. */
function registerReport(target: Client, reporter: Client): number | null {
  const now = Date.now();
  const list = (reports.get(target.ip) ?? []).filter((r) => now - r.t < REPORT_WINDOW_MS);
  list.push({ t: now, by: reporter.ip });
  reports.set(target.ip, list);
  const distinctReporters = new Set(list.map((r) => r.by));
  if (distinctReporters.size >= REPORTERS_BEFORE_BAN) {
    const until = now + BAN_MS;
    bans.set(target.ip, until);
    reports.delete(target.ip);
    return until;
  }
  return null;
}

function allowJoin(c: Client): boolean {
  const now = Date.now();
  c.joinTimes = c.joinTimes.filter((t) => now - t < JOIN_WINDOW_MS);
  if (c.joinTimes.length >= JOIN_MAX) return false;
  c.joinTimes.push(now);
  return true;
}

/* -------------------------------------------------------------------------- */
/*  Gestion des messages client                                               */
/* -------------------------------------------------------------------------- */

function startSearch(c: Client): void {
  const until = banUntil(c.ip);
  if (until) {
    send(c, { type: 'blocked', until });
    return;
  }
  if (!allowJoin(c)) {
    notice(c, 'too_many_joins', 'Doucement ! Attends quelques secondes avant de relancer.');
    return;
  }
  enqueue(c);
}

function handle(c: Client, raw: RawData): void {
  c.isAlive = true;
  let msg: ClientMsg;
  try {
    msg = JSON.parse(raw.toString()) as ClientMsg;
  } catch {
    return;
  }
  if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;

  switch (msg.type) {
    case 'join': {
      if (!TOPIC_IDS.includes(msg.topic)) return;
      detach(c);
      c.topic = msg.topic;
      startSearch(c);
      return;
    }

    case 'next': {
      detach(c);
      startSearch(c);
      return;
    }

    case 'leave': {
      detach(c);
      send(c, { type: 'idle' });
      return;
    }

    case 'report': {
      const target = c.partner;
      if (c.state !== 'chatting' || !target) {
        notice(c, 'not_chatting', "Tu n'es pas en discussion.");
        return;
      }
      c.blocked.add(target.id);
      target.blocked.add(c.id);
      const until = registerReport(target, c);
      detach(c);
      if (until) send(target, { type: 'blocked', until });
      startSearch(c);
      return;
    }

    case 'typing': {
      if (c.state === 'chatting' && c.partner && typeof msg.value === 'boolean') {
        send(c.partner, { type: 'typing', value: msg.value });
      }
      return;
    }

    case 'message': {
      const ref = typeof msg.id === 'string' ? msg.id.slice(0, 40) : undefined;
      if (c.state !== 'chatting' || !c.partner) {
        notice(c, 'not_chatting', "Personne n'est connecté avec toi.", ref);
        return;
      }
      if (typeof msg.text !== 'string') return;
      const text = cleanText(msg.text);
      if (!text) return;
      if (text.length > MAX_MESSAGE_LENGTH) {
        notice(c, 'too_long', `Message trop long (${MAX_MESSAGE_LENGTH} caractères max).`, ref);
        return;
      }

      const now = Date.now();
      c.msgTimes = c.msgTimes.filter((t) => now - t < RATE_WINDOW_MS);
      if (c.msgTimes.length >= RATE_MAX_MESSAGES) {
        notice(c, 'rate_limit', 'Tu écris trop vite. Respire un peu 😉', ref);
        return;
      }
      c.msgTimes.push(now);

      const risky = containsLinkOrPhone(text);
      if (risky && now - c.matchedAt < EARLY_SHARE_DELAY_MS) {
        notice(
          c,
          'too_early',
          'Patiente un peu avant de partager un lien ou un numéro. Prends le temps de discuter d’abord.',
          ref,
        );
        return;
      }

      send(c.partner, { type: 'message', text, flagged: risky || undefined });
      return;
    }
  }
}

function onClose(c: Client): void {
  detach(c);
  clients.delete(c.ws);
  const n = (connectionsPerIp.get(c.ip) ?? 1) - 1;
  if (n <= 0) connectionsPerIp.delete(c.ip);
  else connectionsPerIp.set(c.ip, n);
  scheduleOnlineBroadcast();
}

/* -------------------------------------------------------------------------- */
/*  Ville approximative (IP) — jamais transmise à l'interlocuteur             */
/* -------------------------------------------------------------------------- */

const cityCache = new Map<string, { city: string | null; exp: number }>();

function headerCity(req: http.IncomingMessage): string | null {
  const raw =
    req.headers['x-vercel-ip-city'] ?? req.headers['cf-ipcity'] ?? req.headers['x-appengine-city'];
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (!v) return null;
  try {
    return cleanText(decodeURIComponent(v)).slice(0, 60) || null;
  } catch {
    return cleanText(v).slice(0, 60) || null;
  }
}

async function lookupCity(ip: string): Promise<string | null> {
  if (isPrivateIp(ip)) return null;
  const hit = cityCache.get(ip);
  if (hit && hit.exp > Date.now()) return hit.city;

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 2500);
  let city: string | null = null;
  try {
    const r = await fetch(
      `https://ipwho.is/${encodeURIComponent(ip)}?fields=success,city`,
      { signal: ctrl.signal },
    );
    const j = (await r.json()) as { success?: boolean; city?: string };
    if (j.success && j.city) city = cleanText(j.city).slice(0, 60) || null;
  } catch {
    city = null;
  } finally {
    clearTimeout(timer);
  }
  if (cityCache.size > 5000) cityCache.clear();
  cityCache.set(ip, { city, exp: Date.now() + 60 * 60_000 });
  return city;
}

/* -------------------------------------------------------------------------- */
/*  Serveur HTTP (API + fichiers statiques du build Vite)                     */
/* -------------------------------------------------------------------------- */

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function securityHeaders(res: http.ServerResponse): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'geolocation=(), camera=(), microphone=()');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; connect-src 'self' ws: wss:; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; frame-ancestors 'none'",
  );
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

function serveStatic(req: http.IncomingMessage, res: http.ServerResponse): void {
  if (!fs.existsSync(path.join(DIST_DIR, 'index.html'))) {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Ivoiretchat : le frontend n’est pas construit. Lance « npm run build » ou « npm run dev ».');
    return;
  }

  let pathname = '/';
  try {
    pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }

  let filePath = path.join(DIST_DIR, pathname);
  if (!filePath.startsWith(DIST_DIR)) {
    res.writeHead(403).end();
    return;
  }
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST_DIR, 'index.html'); // fallback SPA
  }

  const ext = path.extname(filePath).toLowerCase();
  const isAsset = pathname.startsWith('/assets/');
  res.writeHead(200, {
    'Content-Type': MIME[ext] ?? 'application/octet-stream',
    'Cache-Control': isAsset ? 'public, max-age=31536000, immutable' : 'no-cache',
  });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  securityHeaders(res);
  const url = req.url ?? '/';

  if (url.startsWith('/api/health')) {
    sendJson(res, 200, { ok: true, online: clients.size });
    return;
  }

  if (url.startsWith('/api/city')) {
    const city = headerCity(req) ?? (await lookupCity(getClientIp(req)));
    sendJson(res, 200, { city });
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405).end();
    return;
  }
  serveStatic(req, res);
});

/* -------------------------------------------------------------------------- */
/*  WebSocket                                                                 */
/* -------------------------------------------------------------------------- */

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });

wss.on('connection', (ws, req) => {
  const origin = req.headers.origin;
  if (ALLOWED_ORIGINS.length > 0 && (!origin || !ALLOWED_ORIGINS.includes(origin))) {
    ws.close(1008, 'Origin not allowed');
    return;
  }

  const ip = getClientIp(req);
  const count = connectionsPerIp.get(ip) ?? 0;
  if (count >= MAX_CONNECTIONS_PER_IP) {
    ws.close(1013, 'Too many connections');
    return;
  }
  connectionsPerIp.set(ip, count + 1);

  const c: Client = {
    id: nextId++,
    ws,
    ip,
    topic: 'tout',
    state: 'idle',
    partner: null,
    blocked: new Set(),
    matchedAt: 0,
    msgTimes: [],
    joinTimes: [],
    isAlive: true,
  };
  clients.set(ws, c);

  send(c, { type: 'online', count: clients.size });
  scheduleOnlineBroadcast();

  ws.on('message', (raw) => handle(c, raw));
  ws.on('pong', () => {
    c.isAlive = true;
  });
  ws.on('close', () => onClose(c));
  ws.on('error', () => ws.terminate());
});

// Détection des connexions mortes (toutes les 30 s)
const heartbeat = setInterval(() => {
  for (const c of clients.values()) {
    if (!c.isAlive) {
      c.ws.terminate();
      continue;
    }
    c.isAlive = false;
    c.ws.ping();
  }
}, 30_000);

// Nettoyage des tables de modération
const janitor = setInterval(() => {
  const now = Date.now();
  for (const [ip, until] of bans) if (until <= now) bans.delete(ip);
  for (const [ip, list] of reports) {
    const fresh = list.filter((r) => now - r.t < REPORT_WINDOW_MS);
    if (fresh.length === 0) reports.delete(ip);
    else reports.set(ip, fresh);
  }
}, 5 * 60_000);
heartbeat.unref();
janitor.unref();

server.listen(PORT, () => {
  console.log(`Ivoiretchat prêt sur http://localhost:${PORT} (WebSocket: /ws)`);
});

function shutdown(): void {
  console.log('Arrêt en cours…');
  for (const c of clients.values()) c.ws.close(1001, 'Server shutting down');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
