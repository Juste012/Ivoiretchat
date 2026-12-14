import { TOPIC_IDS, type Topic } from '../../shared/protocol';

export const CONSENT_KEY = 'ivoiretchat_cookie_consent';
const TOPIC_KEY = 'ivoiretchat_topic';

export type Consent = 'accepted' | 'refused';

export function getConsent(): Consent | null {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === 'accepted' || v === 'refused' ? v : null;
  } catch {
    return null;
  }
}

export function setConsent(value: Consent): void {
  try {
    localStorage.setItem(CONSENT_KEY, value);
    if (value === 'refused') localStorage.removeItem(TOPIC_KEY);
  } catch {
    /* stockage indisponible : on ignore */
  }
}

// Les préférences ne sont mémorisées que si l'utilisateur a accepté.
export function loadTopic(): Topic {
  try {
    if (getConsent() !== 'accepted') return 'tout';
    const v = localStorage.getItem(TOPIC_KEY) as Topic | null;
    return v && TOPIC_IDS.includes(v) ? v : 'tout';
  } catch {
    return 'tout';
  }
}

export function saveTopic(topic: Topic): void {
  try {
    if (getConsent() === 'accepted') localStorage.setItem(TOPIC_KEY, topic);
  } catch {
    /* ignore */
  }
}
