/**
 * Nettoie un contenu modifié dans Pages CMS (fichiers de contenu/*.json).
 *
 * Pages CMS peut écrire null, "" ou [] pour un champ laissé vide : on les
 * retire, pour qu'un champ vide se comporte comme un champ absent (un lien
 * absent masque son bouton, un libellé absent reprend le texte par défaut).
 * Les chemins de fichiers « /img/… » ou « /cv.pdf » écrits par la médiathèque
 * deviennent relatifs (« img/… ») : le site marche aussi dans un sous-dossier.
 *
 * @param {*} valeur
 * @returns {*} la valeur nettoyée, ou undefined si elle est vide
 */
function normaliser(valeur) {
  if (valeur === null || valeur === undefined) return undefined;
  if (typeof valeur === "string") {
    let texte = valeur.trim();
    if (texte === "") return undefined;
    return /^\/[^/\s]\S*$/.test(texte) ? texte.slice(1) : texte;
  }
  if (Array.isArray(valeur)) {
    let liste = valeur.map(normaliser).filter((v) => v !== undefined);
    return liste.length ? liste : undefined;
  }
  if (typeof valeur === "object") {
    let objet = {};
    for (let [cle, v] of Object.entries(valeur)) {
      let propre = normaliser(v);
      if (propre !== undefined) objet[cle] = propre;
    }
    return Object.keys(objet).length ? objet : undefined;
  }
  return valeur;
}

export { normaliser };
