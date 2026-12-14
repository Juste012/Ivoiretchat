export type Status = 'home' | 'searching' | 'chatting' | 'ended' | 'blocked';

export type EndReason = 'partner_left' | 'lost';

export interface ChatMessage {
  id: string;
  from: 'me' | 'stranger';
  text: string;
  flagged?: boolean;
  failed?: boolean;
}
