/**
 * Compétences de l'écran d'attributs. Aucun chiffre ni niveau (décision d'Omar) :
 * chaque compétence liste ses savoir-faire, ses outils et les projets qui la prouvent.
 * L'ordre est celui des nœuds sur la carte.
 */

import contenu from "./contenu/competences.json";
import { normaliser } from "./normaliser.js";

// Contenu modifiable dans Pages CMS (« Mes compétences ») : src/data/contenu/competences.json
const COMPETENCES = Object.fromEntries(
  normaliser(contenu).competences.map(({ cle, ...competence }) => [
    cle,
    { savoirs: [], outils: [], projets: [], ...competence },
  ]),
);

let CompetencesData = {};

/**
 * Une compétence par sa clé.
 *
 * @param {string} cle
 * @returns {Object|null}
 */
CompetencesData.lire = function (cle) {
  return Object.prototype.hasOwnProperty.call(COMPETENCES, cle) ? COMPETENCES[cle] : null;
};

/**
 * Toutes les clés, dans l'ordre de la carte.
 *
 * @returns {string[]}
 */
CompetencesData.cles = function () {
  return Object.keys(COMPETENCES);
};

export { CompetencesData };
