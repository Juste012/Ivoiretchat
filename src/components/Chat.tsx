import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { MAX_MESSAGE_LENGTH, type Topic } from '../../shared/protocol';
import { randomIcebreaker } from '../lib/icebreakers';
import type { ChatMessage, EndReason, Status } from '../types';

interface Props {
  status: Status;
  messages: ChatMessage[];
  partnerTyping: boolean;
  notice: string | null;
  endReason: EndReason | null;
  topic: Topic;
  shortcutsDisabled: boolean;
  onSend: (text: string) => void;
  onTyping: (value: boolean) => void;
  onNext: () => void;
  onReport: () => void;
  onLeave: () => void;
  onRestart: () => void;
  onOpenTerms: () => void;
}

const CONFIRM_MS = 3000;

export default function Chat({
  status,
  messages,
  partnerTyping,
  notice,
  endReason,
  topic,
  shortcutsDisabled,
  onSend,
  onTyping,
  onNext,
  onReport,
  onLeave,
  onRestart,
  onOpenTerms,
}: Props) {
  const [draft, setDraft] = useState('');
  const [confirmNext, setConfirmNext] = useState(false);
  const [confirmReport, setConfirmReport] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const typingRef = useRef(false);
  const typingTimer = useRef<number | undefined>(undefined);
  const nextTimer = useRef<number | undefined>(undefined);
  const reportTimer = useRef<number | undefined>(undefined);

  const chatting = status === 'chatting';

  /* ----------------------- Réinitialisations d'état ---------------------- */
  useEffect(() => {
    // Nouvelle conversation / changement d'état : on remet tout à zéro.
    setDraft('');
    setConfirmNext(false);
    setConfirmReport(false);
    setMenuOpen(false);
    typingRef.current = false;
    window.clearTimeout(typingTimer.current);
    window.clearTimeout(nextTimer.current);
    window.clearTimeout(reportTimer.current);
    if (status === 'chatting') inputRef.current?.focus();
  }, [status]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages.length, partnerTyping, status]);

  useEffect(
    () => () => {
      window.clearTimeout(typingTimer.current);
      window.clearTimeout(nextTimer.current);
      window.clearTimeout(reportTimer.current);
    },
    [],
  );

  /* ------------------------------ Bouton Next ----------------------------- */
  // 1er clic = « Sûr ? » pendant 3 s ; 2e clic = Next →
  const handleNext = useCallback(() => {
    if (!confirmNext) {
      setConfirmNext(true);
      window.clearTimeout(nextTimer.current);
      nextTimer.current = window.setTimeout(() => setConfirmNext(false), CONFIRM_MS);
      return;
    }
    window.clearTimeout(nextTimer.current);
    setConfirmNext(false);
    onNext();
  }, [confirmNext, onNext]);

  // Raccourci clavier : Échap
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || shortcutsDisabled) return;
      if (menuOpen) {
        setMenuOpen(false);
        return;
      }
      if (chatting) handleNext();
      else if (status === 'ended') onRestart();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shortcutsDisabled, menuOpen, chatting, status, handleNext, onRestart]);

  // Fermeture du menu au clic extérieur
  useEffect(() => {
    if (!menuOpen) return;
    const close = () => setMenuOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [menuOpen]);

  /* ------------------------------ Signalement ----------------------------- */
  const handleReport = () => {
    if (!confirmReport) {
      setConfirmReport(true);
      window.clearTimeout(reportTimer.current);
      reportTimer.current = window.setTimeout(() => setConfirmReport(false), CONFIRM_MS);
      return;
    }
    window.clearTimeout(reportTimer.current);
    setConfirmReport(false);
    setMenuOpen(false);
    onReport();
  };

  /* ------------------------------ Saisie / envoi -------------------------- */
  const stopTyping = () => {
    window.clearTimeout(typingTimer.current);
    if (typingRef.current) {
      typingRef.current = false;
      onTyping(false);
    }
  };

  const handleChange = (value: string) => {
    setDraft(value);
    if (!value) {
      stopTyping();
      return;
    }
    if (!typingRef.current) {
      typingRef.current = true;
      onTyping(true);
    }
    window.clearTimeout(typingTimer.current);
    typingTimer.current = window.setTimeout(stopTyping, 1500);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    stopTyping();
    onSend(draft);
    setDraft('');
    inputRef.current?.focus();
  };

  const icebreaker = () => {
    setDraft(randomIcebreaker(topic));
    inputRef.current?.focus();
  };

  /* --------------------------------- Rendu -------------------------------- */
  const headerLabel =
    status === 'searching'
      ? 'Recherche en cours…'
      : chatting
        ? 'Connecté avec un inconnu'
        : endReason === 'lost'
          ? 'Connexion perdue'
          : 'Discussion terminée';

  return (
    <div className="mx-auto flex h-dvh w-full max-w-2xl flex-col bg-stone-50 sm:border-x sm:border-stone-200">
      {/* En-tête */}
      <header className="relative flex items-center gap-3 border-b border-stone-200 bg-white px-3 py-3">
        <button
          type="button"
          onClick={onLeave}
          aria-label="Retour à l'accueil"
          className="rounded-full p-2 text-stone-600 hover:bg-stone-100"
        >
          ←
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold leading-none">
            <span className="text-ci-orange">Ivoire</span>
            <span className="text-ci-green">tchat</span>
          </p>
          <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-stone-500">
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                chatting ? 'bg-ci-green' : status === 'searching' ? 'bg-ci-orange' : 'bg-stone-300'
              }`}
            />
            {headerLabel}
          </p>
        </div>

        <div className="relative" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Menu"
            aria-expanded={menuOpen}
            className="rounded-full px-3 py-2 text-lg leading-none text-stone-600 hover:bg-stone-100"
          >
            ⋯
          </button>
          {menuOpen && (
            <div className="animate-fade-in absolute right-0 top-full z-20 mt-1 w-64 overflow-hidden rounded-xl border border-stone-200 bg-white py-1 text-sm shadow-xl">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenTerms();
                }}
                className="block w-full px-4 py-2.5 text-left text-stone-700 hover:bg-stone-50"
              >
                Conditions d'utilisation &amp; Confidentialité
              </button>
              <button
                type="button"
                disabled={!chatting}
                onClick={handleReport}
                className={`block w-full px-4 py-2.5 text-left font-medium hover:bg-red-50 disabled:cursor-not-allowed disabled:text-stone-300 disabled:hover:bg-transparent ${
                  confirmReport ? 'bg-red-50 text-red-700' : 'text-red-600'
                }`}
              >
                {confirmReport ? 'Confirmer le signalement ?' : 'Signaler / Bloquer'}
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Messages */}
      <div ref={listRef} className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4" aria-live="polite">
        {status === 'searching' && (
          <div className="flex h-full flex-col items-center justify-center text-center text-stone-500">
            <div className="flex gap-1.5" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="h-2.5 w-2.5 animate-dot rounded-full bg-ci-orange"
                  style={{ animationDelay: `${i * 0.2}s` }}
                />
              ))}
            </div>
            <p className="mt-4 text-sm">Recherche d'un inconnu…</p>
          </div>
        )}

        {chatting && messages.length === 0 && (
          <p className="mx-auto mt-6 max-w-xs rounded-xl bg-white px-4 py-3 text-center text-sm text-stone-600 ring-1 ring-stone-200">
            Un inconnu est là. Dis-lui Akwaba 👋
            <br />
            <span className="text-xs text-stone-400">
              Besoin d'inspiration ? Utilise le bouton « Brise-glace ».
            </span>
          </p>
        )}

        {messages.map((m, i) => {
          const mine = m.from === 'me';
          const prev = messages[i - 1];
          const newGroup = !prev || prev.from !== m.from;
          return (
            <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
              {newGroup && (
                <span className="mb-0.5 mt-2 px-1 text-[11px] font-medium text-stone-400">
                  {mine ? 'Toi' : "L'inconnu"}
                </span>
              )}
              <div
                className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[15px] leading-snug ${
                  mine
                    ? `rounded-br-md bg-ci-orange text-white ${m.failed ? 'opacity-50' : ''}`
                    : 'rounded-bl-md bg-white text-stone-800 ring-1 ring-stone-200'
                }`}
              >
                {m.text}
              </div>
              {m.failed && <span className="px-1 text-[11px] text-red-500">Non envoyé</span>}
              {m.flagged && !mine && (
                <span className="px-1 text-[11px] text-amber-600">
                  ⚠️ Prudence : ne clique pas sur des liens et ne partage pas d'infos personnelles.
                </span>
              )}
            </div>
          );
        })}

        {chatting && partnerTyping && (
          <div className="flex items-center gap-2 px-1 pt-2 text-xs text-stone-500">
            <span className="flex gap-1" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="h-1.5 w-1.5 animate-dot rounded-full bg-stone-400"
                  style={{ animationDelay: `${i * 0.2}s` }}
                />
              ))}
            </span>
            L'inconnu est en train d'écrire…
          </div>
        )}

        {status === 'ended' && (
          <p className="mx-auto mt-4 max-w-xs rounded-xl bg-stone-200/60 px-4 py-3 text-center text-sm text-stone-600">
            {endReason === 'lost'
              ? 'La connexion a été perdue. Les messages ont été effacés.'
              : "L'inconnu a quitté la discussion. Les messages ont été effacés."}
          </p>
        )}
      </div>

      {/* Notification */}
      {notice && (
        <div role="alert" className="animate-fade-in mx-3 mb-2 rounded-xl bg-stone-900 px-4 py-2.5 text-sm text-white">
          {notice}
        </div>
      )}

      {/* Pied de page selon l'état */}
      <footer className="border-t border-stone-200 bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
        {chatting && (
          <>
            <div className="mb-2 flex items-center justify-between">
              <button
                type="button"
                onClick={icebreaker}
                className="rounded-full bg-stone-100 px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-200 active:scale-95"
              >
                🧊 Brise-glace
              </button>
              <span className="hidden text-[11px] text-stone-400 sm:inline">
                Échap = Next (2 fois)
              </span>
            </div>
            <form onSubmit={submit} className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleNext}
                aria-label={confirmNext ? 'Confirmer : passer au suivant' : 'Next : passer au suivant'}
                className={`h-11 min-w-[5.5rem] shrink-0 rounded-xl px-3 text-sm font-bold text-white transition active:scale-95 ${
                  confirmNext ? 'bg-red-500 hover:bg-red-600' : 'bg-stone-900 hover:bg-stone-800'
                }`}
              >
                {confirmNext ? 'Sûr ?' : 'Next →'}
              </button>
              <input
                ref={inputRef}
                value={draft}
                onChange={(e) => handleChange(e.target.value)}
                maxLength={MAX_MESSAGE_LENGTH}
                placeholder="Écris ton message…"
                autoComplete="off"
                enterKeyHint="send"
                className="h-11 min-w-0 flex-1 rounded-xl border border-stone-300 bg-stone-50 px-3 text-[15px] outline-none focus:border-ci-orange focus:ring-2 focus:ring-ci-orange/20"
              />
              <button
                type="submit"
                disabled={!draft.trim()}
                aria-label="Envoyer"
                className="h-11 shrink-0 rounded-xl bg-ci-orange px-4 text-sm font-bold text-white transition hover:bg-ci-orange-dark disabled:opacity-40"
              >
                Envoyer
              </button>
            </form>
          </>
        )}

        {status === 'searching' && (
          <button
            type="button"
            onClick={onLeave}
            className="h-11 w-full rounded-xl border border-stone-300 text-sm font-semibold text-stone-700 hover:bg-stone-50"
          >
            Annuler
          </button>
        )}

        {status === 'ended' && (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onRestart}
              className="h-12 w-full rounded-xl bg-ci-orange text-base font-bold text-white transition hover:bg-ci-orange-dark active:scale-[0.98]"
            >
              Discuter avec un nouvel inconnu
            </button>
            <button
              type="button"
              onClick={onLeave}
              className="h-10 w-full rounded-xl text-sm font-medium text-stone-500 hover:bg-stone-100"
            >
              Retour à l'accueil
            </button>
          </div>
        )}
      </footer>
    </div>
  );
}
