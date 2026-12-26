import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import { WebSocket } from 'ws';
import type { ClientMsg, ServerMsg, Topic } from '../shared/protocol';

const PORT = 3900 + Math.floor(Math.random() * 90);
let proc: ChildProcess;
let ipCounter = 0;
const open: TestClient[] = [];

class TestClient {
  ws: WebSocket;
  inbox: ServerMsg[] = [];

  constructor(ip: string) {
    this.ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`, {
      headers: { 'x-forwarded-for': ip },
    });
    this.ws.on('message', (raw) => this.inbox.push(JSON.parse(raw.toString()) as ServerMsg));
    open.push(this);
  }

  ready(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.ws.once('open', () => resolve());
      this.ws.once('error', reject);
    });
  }

  send(msg: ClientMsg | string): void {
    this.ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg));
  }

  async expect<T extends ServerMsg['type']>(
    type: T,
    timeoutMs = 2000,
  ): Promise<Extract<ServerMsg, { type: T }>> {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const i = this.inbox.findIndex((m) => m.type === type);
      if (i >= 0) return this.inbox.splice(i, 1)[0] as Extract<ServerMsg, { type: T }>;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw new Error(`message "${type}" non reçu`);
  }

  async expectNone(type: ServerMsg['type'], waitMs = 300): Promise<void> {
    await new Promise((r) => setTimeout(r, waitMs));
    assert.equal(this.inbox.some((m) => m.type === type), false, `"${type}" inattendu`);
  }
}

async function connect(ip = `10.1.${Math.floor(++ipCounter / 250)}.${ipCounter % 250}`) {
  const c = new TestClient(ip);
  await c.ready();
  return c;
}

async function chatPair(topicA: Topic, topicB: Topic) {
  const a = await connect();
  const b = await connect();
  a.send({ type: 'join', topic: topicA });
  await a.expect('searching');
  b.send({ type: 'join', topic: topicB });
  await b.expect('searching');
  return { a, b };
}

before(async () => {
  proc = spawn(process.execPath, ['--import', 'tsx', 'server/server.ts'], {
    env: { ...process.env, PORT: String(PORT), ALLOWED_ORIGINS: '', TRUST_PROXY: 'true' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise<void>((resolve, reject) => {
    proc.once('exit', () => reject(new Error('le serveur s’est arrêté')));
    proc.stdout!.on('data', (d: Buffer) => {
      if (d.toString().includes('prêt')) resolve();
    });
  });
});

afterEach(async () => {
  for (const c of open.splice(0)) c.ws.terminate();
  await new Promise((r) => setTimeout(r, 100));
});

after(() => {
  for (const c of open) c.ws.terminate();
  proc.kill('SIGKILL');
});

test('apparie deux clients de la même ambiance', async () => {
  const { a, b } = await chatPair('musique', 'musique');
  await a.expect('matched');
  await b.expect('matched');
  a.send({ type: 'message', id: '1', text: 'salut' });
  assert.deepEqual(await b.expect('message'), { type: 'message', text: 'salut' });
});

test('n’apparie pas deux ambiances différentes', async () => {
  const { a, b } = await chatPair('foot', 'conseils');
  await a.expectNone('matched');
  await b.expectNone('matched');
});

test('l’ambiance « tout » est compatible avec toutes les autres', async () => {
  const { a, b } = await chatPair('debats', 'tout');
  await a.expect('matched');
  await b.expect('matched');
});

test('prévient le partenaire quand on quitte', async () => {
  const { a, b } = await chatPair('tout', 'tout');
  await a.expect('matched');
  await b.expect('matched');
  a.send({ type: 'leave' });
  await a.expect('idle');
  await b.expect('partner_left');
});

test('ignore le JSON invalide et refuse un message hors discussion', async () => {
  const a = await connect();
  a.send('pas du json');
  a.send({ type: 'message', id: 'x', text: 'coucou' });
  const n = await a.expect('notice');
  assert.equal(n.code, 'not_chatting');
  assert.equal(n.ref, 'x');
});

test('refuse un message trop long', async () => {
  const { a, b } = await chatPair('tout', 'tout');
  await a.expect('matched');
  await b.expect('matched');
  a.send({ type: 'message', id: 'l', text: 'a'.repeat(501) });
  assert.equal((await a.expect('notice')).code, 'too_long');
  await b.expectNone('message');
});

test('limite le débit à 5 messages par 3 secondes', async () => {
  const { a, b } = await chatPair('tout', 'tout');
  await a.expect('matched');
  await b.expect('matched');
  for (let i = 0; i < 6; i++) a.send({ type: 'message', id: String(i), text: `m${i}` });
  const n = await a.expect('notice');
  assert.equal(n.code, 'rate_limit');
  assert.equal(n.ref, '5');
});

test('refuse un lien pendant la première minute', async () => {
  const { a, b } = await chatPair('tout', 'tout');
  await a.expect('matched');
  await b.expect('matched');
  a.send({ type: 'message', id: 'u', text: 'va sur https://exemple.com' });
  assert.equal((await a.expect('notice')).code, 'too_early');
  await b.expectNone('message');
});

test('limite les recherches à 12 par minute', async () => {
  const a = await connect();
  for (let i = 0; i < 13; i++) a.send({ type: 'join', topic: 'tout' });
  const n = await a.expect('notice');
  assert.equal(n.code, 'too_many_joins');
});

test('refuse la 6e connexion d’une même IP', async () => {
  const ip = '10.9.9.9';
  for (let i = 0; i < 5; i++) await connect(ip);
  const extra = new TestClient(ip);
  const code = await new Promise<number>((resolve) => extra.ws.once('close', (c) => resolve(c)));
  assert.equal(code, 1013);
});

test('bannit une IP signalée par 3 IP distinctes', async () => {
  const target = await connect('10.8.0.1');
  for (let i = 0; i < 3; i++) {
    const reporter = await connect(`10.8.1.${i}`);
    target.send({ type: 'join', topic: 'tout' });
    reporter.send({ type: 'join', topic: 'tout' });
    await reporter.expect('matched');
    await target.expect('matched');
    reporter.send({ type: 'report' });
    if (i === 2) {
      const blocked = await target.expect('blocked');
      assert.ok(blocked.until > Date.now());
    } else {
      await target.expect('partner_left');
    }
    reporter.ws.terminate();
  }
  target.send({ type: 'join', topic: 'tout' });
  await target.expect('blocked');
});
