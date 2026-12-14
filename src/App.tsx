import { useCallback, useState } from 'react';
import type { Topic } from '../shared/protocol';
import { useChat } from './lib/useChat';
import { loadTopic, saveTopic } from './lib/storage';
import CityBanner from './components/CityBanner';
import CookieBanner from './components/CookieBanner';
import TermsModal from './components/TermsModal';
import Home from './components/Home';
import Chat from './components/Chat';

export default function App() {
  const chat = useChat();
  const [termsOpen, setTermsOpen] = useState(false);
  const [topic, setTopic] = useState<Topic>(() => loadTopic());

  const openTerms = useCallback(() => setTermsOpen(true), []);
  const closeTerms = useCallback(() => setTermsOpen(false), []);

  const changeTopic = (t: Topic) => {
    setTopic(t);
    saveTopic(t);
  };

  const start = () => chat.start(topic);

  const minutesLeft = chat.blockedUntil
    ? Math.max(1, Math.ceil((chat.blockedUntil - Date.now()) / 60_000))
    : 0;

  return (
    <div className="min-h-dvh bg-stone-50 text-stone-900">
      <CityBanner />

      {chat.status === 'home' && (
        <Home
          online={chat.online}
          topic={topic}
          onTopicChange={changeTopic}
          onStart={start}
          onOpenTerms={openTerms}
        />
      )}

      {chat.status === 'blocked' && (
        <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-5 text-center">
          <h1 className="text-2xl font-bold">Accès suspendu</h1>
          <p className="mt-3 text-stone-600">
            Plusieurs signalements ont été reçus. L'accès au chat est restreint pendant environ{' '}
            {minutesLeft} min. Merci de respecter les règles de bonne conduite.
          </p>
          <button
            type="button"
            onClick={openTerms}
            className="mt-3 text-sm font-medium text-ci-green underline underline-offset-2"
          >
            Lire les conditions d'utilisation
          </button>
          <button
            type="button"
            onClick={chat.dismissBlocked}
            className="mt-6 rounded-xl bg-stone-900 px-6 py-3 font-semibold text-white"
          >
            Retour à l'accueil
          </button>
        </main>
      )}

      {(chat.status === 'searching' || chat.status === 'chatting' || chat.status === 'ended') && (
        <Chat
          status={chat.status}
          messages={chat.messages}
          partnerTyping={chat.partnerTyping}
          notice={chat.notice}
          endReason={chat.endReason}
          topic={topic}
          shortcutsDisabled={termsOpen}
          onSend={chat.sendMessage}
          onTyping={chat.setTyping}
          onNext={chat.next}
          onReport={chat.report}
          onLeave={chat.leave}
          onRestart={start}
          onOpenTerms={openTerms}
        />
      )}

      <CookieBanner onOpenTerms={openTerms} />
      <TermsModal open={termsOpen} onClose={closeTerms} />
    </div>
  );
}
