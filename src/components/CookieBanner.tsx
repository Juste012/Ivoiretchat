import { useState } from 'react';
import { getConsent, setConsent } from '../lib/storage';

interface Props {
  onOpenTerms: () => void;
  onChoice?: () => void;
}

export default function CookieBanner({ onOpenTerms, onChoice }: Props) {
  const [visible, setVisible] = useState(() => getConsent() === null);

  if (!visible) return null;

  const choose = (value: 'accepted' | 'refused') => {
    setConsent(value);
    setVisible(false);
    onChoice?.();
  };

  return (
    <div
      role="dialog"
      aria-labelledby="cookie-title"
      className="fixed inset-x-0 bottom-0 z-40 p-3 sm:p-4"
    >
      <div className="animate-slide-up mx-auto max-w-2xl rounded-2xl border border-stone-200 bg-white p-4 shadow-xl">
        <h2 id="cookie-title" className="text-sm font-semibold text-stone-900">
          Cookies &amp; confidentialité
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-stone-600">
          Pas de compte, pas de pistage. Nous utilisons uniquement des cookies techniques pour
          assurer le bon fonctionnement du chat en temps réel et mémoriser tes préférences. En
          savoir plus dans nos{' '}
          <button
            type="button"
            onClick={onOpenTerms}
            className="font-medium text-ci-green underline underline-offset-2 hover:text-ci-green-dark"
          >
            Conditions d'utilisation
          </button>
          .
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row-reverse">
          <button
            type="button"
            onClick={() => choose('accepted')}
            className="rounded-xl bg-ci-orange px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-ci-orange-dark active:scale-[0.98]"
          >
            Tout accepter
          </button>
          <button
            type="button"
            onClick={() => choose('refused')}
            className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-700 transition hover:bg-stone-50 active:scale-[0.98]"
          >
            Refuser
          </button>
        </div>
      </div>
    </div>
  );
}
