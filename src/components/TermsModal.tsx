import { useEffect } from 'react';

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function TermsModal({ open, onClose }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="animate-fade-in fixed inset-0 z-[60] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="terms-title"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-stone-200 px-5 py-4">
          <h2 id="terms-title" className="text-sm font-bold leading-snug text-stone-900 sm:text-base">
            CONDITIONS GÉNÉRALES D'UTILISATION ET CONFIDENTIALITÉ — IVOIRETCHAT
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="-mr-2 rounded-full p-2 text-stone-500 hover:bg-stone-100"
          >
            ✕
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto px-5 py-4 text-sm leading-relaxed text-stone-700">
          <section>
            <h3 className="font-semibold text-stone-900">1. Objet du service</h3>
            <p className="mt-1">
              Ivoiretchat est un service de mise en relation aléatoire et de messagerie instantanée
              anonyme (1-à-1), sans création de compte ni utilisation de pseudo. Les échanges ont un
              caractère strictement éphémère : les messages ne sont pas enregistrés dans un
              historique public ni conservés durablement dans une base de données. Dès que l'un des
              interlocuteurs clique sur Next, ferme l'onglet ou quitte la discussion, la session en
              cours est interrompue.
            </p>
          </section>

          <section>
            <h3 className="font-semibold text-stone-900">2. Âge minimum requis (18 ans et plus)</h3>
            <p className="mt-1">
              L'utilisation d'Ivoiretchat est strictement réservée aux personnes majeures âgées
              d'au moins 18 ans. En accédant au site ou en démarrant une discussion, l'utilisateur
              déclare avoir au moins 18 ans révolus. L'accès est interdit aux mineurs.
            </p>
          </section>

          <section>
            <h3 className="font-semibold text-stone-900">
              3. Confidentialité, anonymat et géolocalisation indicative
            </h3>
            <ul className="mt-1 list-disc space-y-2 pl-5">
              <li>
                <strong>Absence de compte et de pseudo :</strong> Aucune inscription, adresse
                e-mail ou mot de passe n'est demandée. Les participants apparaissent simplement
                comme « Toi » et « L'inconnu ».
              </li>
              <li>
                <strong>Affichage éphémère de la ville :</strong> À l'arrivée sur le site, une
                estimation de la ville de connexion (basée sur l'adresse IP ou les informations
                réseau, avec repli sur la Côte d'Ivoire) peut s'afficher brièvement en haut de
                l'écran pendant environ 5 secondes avant de disparaître. Cette indication reste
                locale et n'est pas partagée à l'interlocuteur.
              </li>
              <li>
                <strong>Données techniques :</strong> Les données techniques de connexion (adresse
                IP, empreinte de session) peuvent être traitées temporairement uniquement pour
                assurer la sécurité, prévenir les abus/spams ou répondre à une obligation légale en
                Côte d'Ivoire.
              </li>
            </ul>
          </section>

          <section>
            <h3 className="font-semibold text-stone-900">
              4. Règles de bonne conduite et comportements interdits
            </h3>
            <p className="mt-1">
              L'utilisateur s'engage à respecter les lois en vigueur en Côte d'Ivoire. Il est
              formellement interdit de :
            </p>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              <li>
                Diffuser des propos haineux, discriminatoires, xénophobes, diffamatoires, menaçants
                ou violents ;
              </li>
              <li>Harceler, intimider ou porter atteinte à la vie privée d'autrui ;</li>
              <li>Partager des contenus à caractère sexuel, pornographique ou choquant ;</li>
              <li>Se livrer à des fraudes, arnaques, spams ou diffuser des liens malveillants ;</li>
              <li>
                Divulguer ou demander des données personnelles sensibles (numéro de téléphone,
                adresse exacte, documents d'identité, informations bancaires).
              </li>
            </ul>
          </section>

          <section>
            <h3 className="font-semibold text-stone-900">5. Responsabilité des utilisateurs</h3>
            <p className="mt-1">
              Chaque utilisateur est seul responsable des messages et informations qu'il choisit de
              partager. Ivoiretchat n'exerce pas de contrôle éditorial préalable sur les échanges
              en temps réel. L'utilisateur reste seul juge de sa prudence s'il décide de poursuivre
              une discussion en dehors d'Ivoiretchat.
            </p>
          </section>

          <section>
            <h3 className="font-semibold text-stone-900">
              6. Modération, signalement et suspension
            </h3>
            <p className="mt-1">
              Ivoiretchat met à disposition un bouton « Signaler / Bloquer » et des protections
              techniques anti-spam. En cas d'abus ou de violation des présentes conditions, l'accès
              au service peut être restreint ou bloqué temporairement sans préavis.
            </p>
          </section>

          <section>
            <h3 className="font-semibold text-stone-900">7. Cookies et stockage technique</h3>
            <p className="mt-1">
              Ivoiretchat utilise uniquement des cookies ou mécanismes de stockage local nécessaires
              au fonctionnement du site et à la mémorisation des choix techniques (consentement
              cookies, préférences de son ou d'affichage, sécurité anti-spam), sans suivi
              publicitaire.
            </p>
          </section>

          <section>
            <h3 className="font-semibold text-stone-900">8. Disponibilité et droit applicable</h3>
            <p className="mt-1">
              Le service est fourni « en l'état », sans garantie d'interruption ou de disponibilité
              permanente. Les présentes conditions sont régies par le droit ivoirien et tout litige
              relève des juridictions compétentes en Côte d'Ivoire.
            </p>
          </section>
        </div>

        <div className="border-t border-stone-200 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-stone-800"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}
