import type { Topic } from '../../shared/protocol';

const TOPICS: { id: Topic; label: string }[] = [
  { id: 'tout', label: 'Tout' },
  { id: 'musique', label: '🎵 Musique / Rap Ivoire' },
  { id: 'debats', label: '💬 Débats & Société' },
  { id: 'conseils', label: '🤝 Conseils' },
  { id: 'foot', label: '⚽ Foot / Éléphants' },
];

interface Props {
  online: number | null;
  topic: Topic;
  onTopicChange: (t: Topic) => void;
  onStart: () => void;
  onOpenTerms: () => void;
}

export default function Home({ online, topic, onTopicChange, onStart, onOpenTerms }: Props) {
  return (
    <main className="flex min-h-dvh flex-col">
      {/* Bande tricolore */}
      <div className="flex h-1.5 w-full" aria-hidden="true">
        <div className="flex-1 bg-ci-orange" />
        <div className="flex-1 bg-white" />
        <div className="flex-1 bg-ci-green" />
      </div>

      <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-5 py-10 text-center">
        <h1 className="text-5xl font-extrabold tracking-tight sm:text-6xl">
          <span className="text-ci-orange">Ivoire</span>
          <span className="text-ci-green">tchat</span>
        </h1>

        <p className="mt-4 text-base text-stone-600 sm:text-lg">
          Une discussion anonyme, un inconnu au pays, zéro trace.
        </p>

        <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm text-stone-600 shadow-sm ring-1 ring-stone-200">
          <span className="relative flex h-2.5 w-2.5">
            <span
              className={`absolute inline-flex h-full w-full rounded-full bg-ci-green opacity-60 ${
                online !== null ? 'animate-ping' : ''
              }`}
            />
            <span
              className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                online !== null ? 'bg-ci-green' : 'bg-stone-300'
              }`}
            />
          </span>
          {online === null
            ? 'Connexion…'
            : `${online} ${online > 1 ? 'personnes connectées' : 'personne connectée'}`}
        </p>

        <fieldset className="mt-8 w-full">
          <legend className="mb-2 w-full text-xs font-semibold uppercase tracking-wide text-stone-500">
            Ambiance (optionnel)
          </legend>
          <div className="flex flex-wrap justify-center gap-2" role="radiogroup">
            {TOPICS.map((t) => {
              const active = t.id === topic;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onTopicChange(t.id)}
                  className={`rounded-full px-3.5 py-2 text-sm font-medium transition active:scale-95 ${
                    active
                      ? 'bg-stone-900 text-white'
                      : 'bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-100'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </fieldset>

        <button
          type="button"
          onClick={onStart}
          className="mt-8 w-full rounded-2xl bg-ci-orange px-6 py-4 text-lg font-bold text-white shadow-lg shadow-ci-orange/30 transition hover:bg-ci-orange-dark active:scale-[0.98]"
        >
          Discuter avec un inconnu
        </button>

        <p className="mt-4 text-xs leading-relaxed text-stone-500">
          En cliquant sur Discuter, tu confirmes avoir au moins 18 ans et accepter nos{' '}
          <button
            type="button"
            onClick={onOpenTerms}
            className="font-medium text-ci-green underline underline-offset-2 hover:text-ci-green-dark"
          >
            Conditions d'utilisation &amp; Confidentialité
          </button>
          .
        </p>
      </div>

      <footer className="px-5 pb-28 pt-4 text-center text-xs text-stone-500 sm:pb-8">
        <p>
          Créé par{' '}
          <a
            href="https://github.com/Juste012"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-stone-700 underline underline-offset-2 hover:text-ci-orange"
          >
            GitHub : Juste012
          </a>
          <span className="mx-2" aria-hidden="true">
            ·
          </span>
          <a
            href="https://wa.me/2250778502624"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-stone-700 underline underline-offset-2 hover:text-ci-green"
          >
            WhatsApp : +225 07 78 50 26 24
          </a>
        </p>
      </footer>
    </main>
  );
}
