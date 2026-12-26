import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClientMsg, ServerMsg, Topic } from '../../shared/protocol';
import type { ChatMessage, EndReason, Status } from '../types';

export function useChat() {
  const [status, setStatusState] = useState<Status>('home');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [online, setOnline] = useState<number | null>(null);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [endReason, setEndReason] = useState<EndReason | null>(null);
  const [blockedUntil, setBlockedUntil] = useState<number | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const statusRef = useRef<Status>('home');
  const topicRef = useRef<Topic>('tout');
  const pendingRef = useRef<ClientMsg | null>(null);
  const counterRef = useRef(0);

  const setStatus = useCallback((s: Status) => {
    statusRef.current = s;
    setStatusState(s);
  }, []);

  /* ------------------------- Connexion WebSocket ------------------------- */
  useEffect(() => {
    let disposed = false;
    let retry = 0;
    let timer: number | undefined;

    const handle = (msg: ServerMsg) => {
      switch (msg.type) {
        case 'online':
          setOnline(msg.count);
          break;
        case 'searching':
          setStatus('searching');
          break;
        case 'matched':
          setMessages([]);
          setPartnerTyping(false);
          setEndReason(null);
          setStatus('chatting');
          break;
        case 'message':
          setPartnerTyping(false);
          setMessages((m) => [
            ...m,
            { id: `s${++counterRef.current}`, from: 'stranger', text: msg.text, flagged: msg.flagged },
          ]);
          break;
        case 'typing':
          setPartnerTyping(msg.value);
          break;
        case 'partner_left':
          setMessages([]);
          setPartnerTyping(false);
          setEndReason('partner_left');
          setStatus('ended');
          break;
        case 'idle':
          break;
        case 'notice':
          setNotice(msg.message);
          if (msg.ref) {
            setMessages((m) => m.map((x) => (x.id === msg.ref ? { ...x, failed: true } : x)));
          }
          break;
        case 'blocked':
          setBlockedUntil(msg.until);
          setPartnerTyping(false);
          setStatus('blocked');
          break;
      }
    };

    const open = () => {
      if (disposed) return;
      const proto = location.protocol === 'https:' ? 'wss' : 'ws';
      const ws = new WebSocket(`${proto}://${location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        retry = 0;
        const pending = pendingRef.current;
        if (pending) {
          pendingRef.current = null;
          ws.send(JSON.stringify(pending));
        }
      };

      ws.onmessage = (ev) => {
        try {
          handle(JSON.parse(ev.data as string) as ServerMsg);
        } catch {
          /* message invalide : ignoré */
        }
      };

      ws.onclose = () => {
        if (wsRef.current === ws) wsRef.current = null;
        if (disposed) return;
        setOnline(null);
        if (statusRef.current === 'searching' || statusRef.current === 'chatting') {
          pendingRef.current = null;
          setPartnerTyping(false);
          setEndReason('lost');
          setStatus('ended');
        }
        retry += 1;
        timer = window.setTimeout(open, Math.min(1000 * 2 ** retry, 8000));
      };

      ws.onerror = () => ws.close();
    };

    open();
    return () => {
      disposed = true;
      window.clearTimeout(timer);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [setStatus]);

  // Les notifications disparaissent seules après 4 s.
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(t);
  }, [notice]);

  /* ------------------------------- Actions ------------------------------- */
  const send = useCallback((m: ClientMsg) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m));
    else if (m.type === 'join') pendingRef.current = m; // envoyé dès la (re)connexion
  }, []);

  const resetConversation = useCallback(() => {
    setMessages([]);
    setPartnerTyping(false);
    setEndReason(null);
    setNotice(null);
  }, []);

  /** Lance la recherche d'un inconnu (depuis l'accueil ou l'écran de fin). */
  const start = useCallback(
    (topic: Topic) => {
      topicRef.current = topic;
      resetConversation();
      setStatus('searching');
      send({ type: 'join', topic });
    },
    [resetConversation, send, setStatus],
  );

  /** Bouton Next : quitte la room actuelle et cherche un nouvel inconnu. */
  const next = useCallback(() => {
    resetConversation();
    setStatus('searching');
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) send({ type: 'next' });
    else send({ type: 'join', topic: topicRef.current });
  }, [resetConversation, send, setStatus]);

  const report = useCallback(() => {
    resetConversation();
    setStatus('searching');
    send({ type: 'report' });
  }, [resetConversation, send, setStatus]);

  const leave = useCallback(() => {
    pendingRef.current = null;
    resetConversation();
    setStatus('home');
    send({ type: 'leave' });
  }, [resetConversation, send, setStatus]);

  const sendMessage = useCallback(
    (raw: string) => {
      const text = raw.trim();
      if (!text || statusRef.current !== 'chatting') return;
      const id = `m${++counterRef.current}`;
      setMessages((m) => [...m, { id, from: 'me', text }]);
      send({ type: 'message', id, text });
    },
    [send],
  );

  const setTyping = useCallback(
    (value: boolean) => {
      if (statusRef.current === 'chatting') send({ type: 'typing', value });
    },
    [send],
  );

  const dismissBlocked = useCallback(() => {
    setBlockedUntil(null);
    setStatus('home');
  }, [setStatus]);

  return {
    status,
    messages,
    online,
    partnerTyping,
    notice,
    endReason,
    blockedUntil,
    start,
    next,
    report,
    leave,
    sendMessage,
    setTyping,
    dismissBlocked,
  };
}
