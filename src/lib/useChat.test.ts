import assert from 'node:assert/strict';
import { test } from 'node:test';
import React, { act } from 'react';
import TestRenderer from 'react-test-renderer';
import { useChat } from './useChat';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

class FakeWebSocket {
  static OPEN = 1;
  static last: FakeWebSocket;
  readyState = 1;
  onopen?: () => void;
  onmessage?: (ev: { data: string }) => void;
  onclose?: () => void;
  onerror?: () => void;
  constructor() {
    FakeWebSocket.last = this;
  }
  send() {}
  close() {}
}

test('partner_left efface les messages affichés', async () => {
  (globalThis as any).WebSocket = FakeWebSocket;
  (globalThis as any).location = { protocol: 'http:', host: 'localhost' };
  (globalThis as any).window = globalThis;

  let chat!: ReturnType<typeof useChat>;
  const Probe = () => {
    chat = useChat();
    return null;
  };
  let renderer!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    renderer = TestRenderer.create(React.createElement(Probe));
  });
  const push = (msg: object) =>
    act(async () => {
      FakeWebSocket.last.onmessage!({ data: JSON.stringify(msg) });
    });

  await push({ type: 'matched' });
  await push({ type: 'message', text: 'salut', flagged: false });
  assert.equal(chat.messages.length, 1);

  await push({ type: 'partner_left' });
  assert.equal(chat.status, 'ended');
  assert.equal(chat.messages.length, 0);

  await act(async () => renderer.unmount());
});
