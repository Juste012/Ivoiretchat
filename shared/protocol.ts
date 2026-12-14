// Protocole WebSocket partagé entre le client et le serveur.

export const TOPIC_IDS = ['tout', 'musique', 'debats', 'conseils', 'foot'] as const;
export type Topic = (typeof TOPIC_IDS)[number];

export const MAX_MESSAGE_LENGTH = 500;

export type ClientMsg =
  | { type: 'join'; topic: Topic }
  | { type: 'message'; id: string; text: string }
  | { type: 'typing'; value: boolean }
  | { type: 'next' }
  | { type: 'report' }
  | { type: 'leave' };

export type NoticeCode =
  | 'rate_limit'
  | 'too_early'
  | 'too_long'
  | 'too_many_joins'
  | 'not_chatting';

export type ServerMsg =
  | { type: 'online'; count: number }
  | { type: 'searching' }
  | { type: 'matched' }
  | { type: 'message'; text: string; flagged?: boolean }
  | { type: 'typing'; value: boolean }
  | { type: 'partner_left' }
  | { type: 'idle' }
  | { type: 'notice'; code: NoticeCode; message: string; ref?: string }
  | { type: 'blocked'; until: number };
