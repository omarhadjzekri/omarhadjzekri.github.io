/**
 * Identité et coordonnées d'Omar (texte dans contenu/profil.json). Une seule source pour l'accueil, le profil,
 * le contact et les fichiers about.txt / contact.txt du terminal.
 */

import contenu from "./contenu/profil.json";
import { normaliser } from "./normaliser.js";

// Contenu modifiable dans Pages CMS (« Mon profil ») : src/data/contenu/profil.json
const PROFIL = { faits: [], ...normaliser(contenu) };

let ProfilData = {};

/**
 * Le profil complet.
 *
 * @returns {Object}
 */
ProfilData.lire = function () {
  return PROFIL;
};

export { ProfilData };
