/**
 * Vérifie les contenus modifiés dans Pages CMS avant la construction (npm run build).
 * Une erreur arrête tout : rien n'est construit ni envoyé, le site en ligne ne bouge pas.
 * Chaque message dit, en français, où se trouve le problème.
 *
 * Usage : node scripts/verifier-contenu.mjs [dossier du projet]
 */
import fs from "node:fs";
import path from "node:path";

const RACINE = path.resolve(process.argv[2] || ".");
const CONTENU = path.join(RACINE, "src/data/contenu");
const ICONES = ["i-user", "i-folder", "i-chart", "i-mail", "i-term", "i-code", "i-brace", "i-pen",
  "i-db", "i-wave", "i-bag", "i-ai", "i-radar", "i-logo"];
const DOSSIERS = { sites: "Sites web", maquettes: "Maquettes UI", graphisme: "Graphisme et motion" };
const erreurs = [];

const vide = (v) => v === null || v === undefined || (typeof v === "string" && v.trim() === "");
const texte = (v) => (vide(v) ? "" : String(v).trim());

function lireJson(nom, etiquette) {
  let fichier = path.join(CONTENU, nom);
  try {
    return JSON.parse(fs.readFileSync(fichier, "utf8"));
  } catch (e) {
    erreurs.push(`${etiquette} : le fichier ${nom} est illisible (${e.code === "ENOENT" ? "absent" : "JSON invalide"}).`);
    return null;
  }
}

function exiger(objet, champs, ou) {
  for (let [cle, libelle] of Object.entries(champs)) {
    if (vide(objet?.[cle])) erreurs.push(`${ou} : le champ « ${libelle} » est vide.`);
  }
}

function lienHttps(valeur, ou, libelle) {
  if (vide(valeur)) return;
  if (!/^https:\/\/[^\s]+$/.test(texte(valeur))) erreurs.push(`${ou} : le lien « ${libelle} » doit commencer par https:// (sans espace).`);
}

function fichierPublic(chemin, ou, libelle) {
  if (vide(chemin)) return;
  let relatif = texte(chemin).replace(/^\/+/, "");
  if (relatif.includes("..") || !fs.existsSync(path.join(RACINE, "public", relatif))) {
    erreurs.push(`${ou} : le fichier « ${libelle} » (${relatif}) est introuvable. Choisissez-le à nouveau dans la médiathèque.`);
  }
}

function liste(valeur) {
  return Array.isArray(valeur) ? valeur : [];
}

// --- Profil ---
let profil = lireJson("profil.json", "Mon profil");
if (profil) {
  let ou = "Mon profil";
  exiger(profil, { prenom: "Prénom", nomComplet: "Nom complet", accroche: "Accroche", presentation: "Présentation", mail: "Adresse e-mail" }, ou);
  if (!vide(profil.mail) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texte(profil.mail))) erreurs.push(`${ou} : l'adresse e-mail « ${texte(profil.mail)} » n'est pas valide.`);
  for (let reseau of ["linkedin", "github"]) {
    lienHttps(profil[reseau]?.url, ou, reseau === "linkedin" ? "LinkedIn" : "GitHub");
    if (!vide(profil[reseau]?.url) && vide(profil[reseau]?.texte)) erreurs.push(`${ou} : le texte affiché du lien ${reseau === "linkedin" ? "LinkedIn" : "GitHub"} est vide.`);
  }
  fichierPublic(profil.cv, ou, "CV");
  liste(profil.faits).forEach((f, i) => exiger(f, { libelle: "Libellé", valeur: "Valeur" }, `${ou} › info rapide ${i + 1}`));
}

// --- Projets ---
let projets = lireJson("projets.json", "Mes projets");
let cles = new Set();
if (projets) {
  let tous = liste(projets.projets);
  if (!tous.length) erreurs.push("Mes projets : il faut au moins un projet.");
  tous.forEach((p, i) => {
    let ou = `Mes projets › projet ${i + 1}${vide(p?.nom) ? "" : ` « ${texte(p.nom)} »`}`;
    let cle = texte(p?.cle);
    if (!/^[a-z0-9-]{1,20}$/.test(cle)) erreurs.push(`${ou} : l'identifiant « ${cle} » doit faire 1 à 20 caractères parmi a-z, 0-9 et tiret.`);
    else if (cles.has(cle)) erreurs.push(`${ou} : l'identifiant « ${cle} » est déjà pris par un autre projet.`);
    cles.add(cle);
    if (!(texte(p?.dossier) in DOSSIERS)) erreurs.push(`${ou} : choisissez un dossier (${Object.values(DOSSIERS).join(" ou ")}).`);
    exiger(p, { nom: "Nom", badge: "Badge", code: "Code court", type: "Type", annee: "Année", description: "Description courte", objectif: "Objectif", resultat: "Résultat" }, ou);
    if (!ICONES.includes(texte(p?.icone))) erreurs.push(`${ou} : choisissez une icône dans la liste.`);
    liste(p?.meta).forEach((m, j) => exiger(m, { libelle: "Libellé", valeur: "Valeur" }, `${ou} › info ${j + 1}`));
    liste(p?.captures).forEach((c, j) => {
      let ouC = `${ou} › capture ${j + 1}`;
      exiger(c, { src: "Image", legende: "Légende" }, ouC);
      fichierPublic(c?.src, ouC, "Image");
      if (!vide(c?.src) && !/\.(webp|jpe?g|png)$/i.test(texte(c.src))) erreurs.push(`${ouC} : l'image doit être en JPG, PNG ou WebP.`);
      fichierPublic(c?.video, ouC, "Vidéo");
      if (!vide(c?.video) && !/\.mp4$/i.test(texte(c.video))) erreurs.push(`${ouC} : la vidéo doit être en MP4.`);
    });
    lienHttps(p?.liens?.maquette, ou, "maquette / site");
    lienHttps(p?.liens?.code, ou, "code");
  });
}

// --- Compétences ---
let competences = lireJson("competences.json", "Mes compétences");
if (competences) {
  let vues = new Set();
  liste(competences.competences).forEach((c, i) => {
    let ou = `Mes compétences › compétence ${i + 1}${vide(c?.nom) ? "" : ` « ${texte(c.nom)} »`}`;
    let cle = texte(c?.cle);
    if (!/^[a-z0-9-]{1,20}$/.test(cle)) erreurs.push(`${ou} : l'identifiant « ${cle} » doit faire 1 à 20 caractères parmi a-z, 0-9 et tiret.`);
    else if (vues.has(cle)) erreurs.push(`${ou} : l'identifiant « ${cle} » est déjà pris.`);
    vues.add(cle);
    exiger(c, { nom: "Nom", description: "Description" }, ou);
    if (!ICONES.includes(texte(c?.icone))) erreurs.push(`${ou} : choisissez une icône dans la liste.`);
    if (projets) liste(c?.projets).forEach((cp) => {
      if (!vide(cp) && !cles.has(texte(cp))) erreurs.push(`${ou} : le projet « ${texte(cp)} » n'existe pas (identifiants valides : ${[...cles].join(", ")}).`);
    });
  });
}

if (erreurs.length) {
  console.error(`\n✗ ${erreurs.length} problème(s) dans le contenu, rien n'est publié :\n`);
  for (let e of erreurs) console.error(`  • ${e}`);
  console.error("");
  process.exit(1);
}
console.log("✓ Contenu vérifié (profil, projets, compétences).");
