import { useEffect, useState } from 'react';

const DISPLAY_MS = 5000; // exactement 5 secondes
const FALLBACK = "Côte d'Ivoire";

/**
 * Bandeau éphémère en haut de l'écran : « 📍 Connecté depuis Abidjan ».
 * Ville estimée via l'IP côté serveur (/api/city), sans GPS.
 * Jamais transmise à l'interlocuteur.
 */
export default function CityBanner() {
  const [label, setLabel] = useState<string | null>(null);

  useEffect(() => {
    let hideTimer: number | undefined;
    const ctrl = new AbortController();
    const abortTimer = window.setTimeout(() => ctrl.abort(), 4000);

    const show = (city: string | null) => {
      setLabel(city || FALLBACK);
      hideTimer = window.setTimeout(() => setLabel(null), DISPLAY_MS);
    };

    fetch('/api/city', { signal: ctrl.signal, cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { city: null }))
      .then((j: { city?: string | null }) => show(j.city ?? null))
      .catch(() => show(null))
      .finally(() => window.clearTimeout(abortTimer));

    return () => {
      ctrl.abort();
      window.clearTimeout(abortTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (!label) return null;

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-3"
    >
      <div className="animate-slide-down rounded-full bg-stone-900/90 px-4 py-2 text-sm font-medium text-white shadow-lg backdrop-blur">
        📍 Connecté depuis {label}
      </div>
    </div>
  );
}
