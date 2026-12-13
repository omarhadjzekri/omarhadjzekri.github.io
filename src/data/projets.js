/**
 * Projets présentés dans le portfolio.
 *
 * Le texte est dans contenu/projets.json (modifiable dans Pages CMS).
 * Chaque projet a une clé courte (cc, st…) utilisée partout : arbre de
 * l'explorateur, fiches, compétences, fichiers du terminal.
 * Les captures sont dans public/img/projets/<clé>/. Une capture peut porter une
 * vidéo (champ video, MP4) : l'image sert alors d'affiche et de miniature.
 * liens : adresses de la maquette (touche F) et du code (touche G) ; un lien
 * absent masque le bouton. libellesLiens remplace le texte par défaut du bouton.
 */

import contenu from "./contenu/projets.json";
import { normaliser } from "./normaliser.js";

// Contenu modifiable dans Pages CMS (« Mes projets ») : src/data/contenu/projets.json.
// Le fichier est une liste ordonnée ; ici, un objet indexé par clé.
const LISTE = normaliser(contenu).projets;
const PROJETS = Object.fromEntries(
  LISTE.map(({ cle, dossier, ...projet }) => [
    cle,
    { meta: [], etapes: [], captures: [], technos: [], ...projet, liens: projet.liens || {} },
  ]),
);

/** Dossiers de l'explorateur, dans l'ordre d'affichage. Chaque projet choisit son dossier. */
const CATEGORIES = [
  { id: "sites", libelle: "Sites web", icone: "i-code" },
  { id: "maquettes", libelle: "Maquettes UI", icone: "i-pen" },
  { id: "graphisme", libelle: "Graphisme et motion", icone: "i-wave" },
].map((c) => ({ ...c, projets: LISTE.filter((p) => p.dossier === c.id).map((p) => p.cle) }));

/** Textes par défaut des boutons de lien. */
const LIBELLES_LIENS = {
  maquette: { libelle: "Voir la maquette", nom: "maquette Figma" },
  code: { libelle: "Voir le code", nom: "code source" },
};

let ProjetsData = {};

/**
 * Un projet par sa clé.
 *
 * @param {string} cle
 * @returns {Object|null}
 */
ProjetsData.lire = function (cle) {
  return Object.prototype.hasOwnProperty.call(PROJETS, cle) ? PROJETS[cle] : null;
};

/**
 * Toutes les clés de projets, dans l'ordre des dossiers.
 *
 * @returns {string[]}
 */
ProjetsData.cles = function () {
  return CATEGORIES.flatMap((c) => c.projets);
};

/**
 * Les dossiers de l'explorateur.
 *
 * @returns {Array<{id: string, libelle: string, icone: string, projets: string[]}>}
 */
ProjetsData.categories = function () {
  return CATEGORIES;
};

/**
 * Texte du bouton et nom du lien pour un projet : « Voir le site » / « site en ligne »…
 *
 * @param {string} cle
 * @param {"maquette"|"code"} sorte
 * @returns {{libelle: string, nom: string}}
 */
ProjetsData.libelleLien = function (cle, sorte) {
  let projet = ProjetsData.lire(cle);
  return (projet && projet.libellesLiens && projet.libellesLiens[sorte]) || LIBELLES_LIENS[sorte];
};

export { ProjetsData };
