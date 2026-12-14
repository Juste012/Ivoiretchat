import type { Topic } from '../../shared/protocol';

const GENERAL = [
  'Tu es de quelle commune d’Abidjan (ou d’ailleurs) ?',
  'Attiéké-poisson, garba ou alloco : tu défends lequel ?',
  'Ton coin préféré à Abidjan : Cocody, Marcory, Yopougon ou le Plateau ?',
  'Un mot ou une expression nouchi que tu adores ?',
  'Ton meilleur souvenir de vacances au village ?',
  'Grand-Bassam, Assinie, San-Pédro ou Man : tu pars où demain ?',
  'Maquis ambiancé ou soirée tranquille à la maison ?',
  'C’est quoi ton rêve que tu n’as pas encore osé réaliser ?',
];

const BY_TOPIC: Record<Exclude<Topic, 'tout'>, string[]> = {
  musique: [
    'Quelle est la dernière chanson ivoirienne que tu as écoutée en boucle ?',
    'Coupé-décalé, zouglou, rap ivoire ou afro : ton camp ?',
    'Un artiste ivoirien que tout le monde devrait découvrir ?',
    'Le meilleur concert (ou la meilleure soirée) de ta vie ?',
  ],
  debats: [
    'Selon toi, quel est le plus gros défi des jeunes en Côte d’Ivoire aujourd’hui ?',
    'Réussir au pays ou partir à l’étranger : ton avis ?',
    'Un changement que tu aimerais voir dans ta ville ?',
    'Les réseaux sociaux nous rapprochent ou nous éloignent ?',
  ],
  conseils: [
    'Quel conseil tu donnerais à ton toi d’il y a cinq ans ?',
    'Un conseil qui a changé ta vie ?',
    'Un projet sur lequel tu aimerais avoir un avis extérieur ?',
    'Comment tu gères la pression du boulot ou des études ?',
  ],
  foot: [
    'Les Éléphants à la prochaine CAN : tu y crois ?',
    'Ton joueur ivoirien préféré de tous les temps ?',
    'Le match qui t’a le plus fait vibrer ?',
    'ASEC ou Africa Sports : tu supportes qui ?',
  ],
};

export function randomIcebreaker(topic: Topic): string {
  const pool = topic === 'tout' ? GENERAL : [...BY_TOPIC[topic], ...GENERAL.slice(0, 3)];
  return pool[Math.floor(Math.random() * pool.length)];
}
