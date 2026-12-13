// Tests de la chaîne « Pages CMS → vérification → construction ». Lancer : npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { normaliser } from "../../src/data/normaliser.js";

const RACINE = path.resolve(import.meta.dirname, "../..");
const VERIF = path.join(RACINE, "scripts/verifier-contenu.mjs");
const PREP = path.join(RACINE, "scripts/preparer-hebergement.mjs");

/** Copie le contenu et public/ dans un dossier temporaire, applique une modification, lance la vérification. */
function verifier(modifier) {
  let dir = fs.mkdtempSync(path.join(os.tmpdir(), "nos-"));
  fs.cpSync(path.join(RACINE, "src/data/contenu"), path.join(dir, "src/data/contenu"), { recursive: true });
  fs.cpSync(path.join(RACINE, "public"), path.join(dir, "public"), { recursive: true });
  let lire = (n) => JSON.parse(fs.readFileSync(path.join(dir, "src/data/contenu", n + ".json"), "utf8"));
  let ecrire = (n, d) => fs.writeFileSync(path.join(dir, "src/data/contenu", n + ".json"), typeof d === "string" ? d : JSON.stringify(d));
  modifier?.({ lire, ecrire, dir });
  let r = spawnSync("node", [VERIF, dir], { encoding: "utf8" });
  fs.rmSync(dir, { recursive: true, force: true });
  return { ok: r.status === 0, sortie: r.stdout + r.stderr };
}

const projet = (lire, i = 0) => { let d = lire("projets"); return [d, d.projets[i]]; };

test("le contenu actuel passe", () => assert.ok(verifier().ok));

test("champs vides écrits par Pages CMS (null, \"\") acceptés s'ils sont facultatifs", () => {
  let r = verifier(({ lire, ecrire }) => {
    let [d, p] = projet(lire);
    p.liens = { maquette: "", code: null };
    p.libellesLiens = { maquette: { libelle: null, nom: "" } };
    p.etapes = [];
    ecrire("projets", d);
  });
  assert.ok(r.ok, r.sortie);
});

test("chemin d'image en /img/… (médiathèque) accepté", () => {
  let r = verifier(({ lire, ecrire }) => {
    let [d, p] = projet(lire);
    p.captures[0].src = "/" + p.captures[0].src;
    ecrire("projets", d);
  });
  assert.ok(r.ok, r.sortie);
});

const echecs = {
  "nom de projet vide": [({ lire, ecrire }) => { let [d, p] = projet(lire); p.nom = " "; ecrire("projets", d); }, /projet 1 : le champ « Nom » est vide/],
  "image introuvable": [({ lire, ecrire }) => { let [d, p] = projet(lire); p.captures[0].src = "/img/projets/cc/supprimee.jpg"; ecrire("projets", d); }, /capture 1 : le fichier « Image » .* introuvable/],
  "image hors du site": [({ lire, ecrire }) => { let [d, p] = projet(lire); p.captures[0].src = "../package.json"; ecrire("projets", d); }, /introuvable/],
  "vidéo introuvable": [({ lire, ecrire }) => { let [d, p] = projet(lire); p.captures[0].video = "/img/projets/cc/absente.mp4"; ecrire("projets", d); }, /capture 1 : le fichier « Vidéo » .* introuvable/],
  "vidéo pas en MP4": [({ lire, ecrire }) => { let [d, p] = projet(lire); p.captures[0].video = p.captures[0].src; ecrire("projets", d); }, /la vidéo doit être en MP4/],
  "légende vide": [({ lire, ecrire }) => { let [d, p] = projet(lire); p.captures[1].legende = ""; ecrire("projets", d); }, /capture 2 : le champ « Légende » est vide/],
  "lien non https": [({ lire, ecrire }) => { let [d, p] = projet(lire); p.liens.code = "http://exemple.fr"; ecrire("projets", d); }, /doit commencer par https:\/\//],
  "identifiant en double": [({ lire, ecrire }) => { let d = lire("projets"); d.projets[1].cle = d.projets[0].cle; ecrire("projets", d); }, /déjà pris/],
  "identifiant invalide": [({ lire, ecrire }) => { let [d, p] = projet(lire); p.cle = "Mon Projet"; ecrire("projets", d); }, /identifiant « Mon Projet »/],
  "dossier absent": [({ lire, ecrire }) => { let [d, p] = projet(lire); p.dossier = null; ecrire("projets", d); }, /choisissez un dossier/],
  "icône inconnue": [({ lire, ecrire }) => { let [d, p] = projet(lire); p.icone = "i-licorne"; ecrire("projets", d); }, /choisissez une icône/],
  "compétence liée à un projet supprimé": [({ lire, ecrire }) => { let d = lire("competences"); d.competences[0].projets.push("zz"); ecrire("competences", d); }, /le projet « zz » n'existe pas/],
  "e-mail invalide": [({ lire, ecrire }) => { let d = lire("profil"); d.mail = "omar@"; ecrire("profil", d); }, /adresse e-mail « omar@ » n'est pas valide/],
  "JSON cassé": [({ ecrire }) => ecrire("projets", "{ \"projets\": ["), /projets.json est illisible/],
  "aucun projet": [({ ecrire }) => ecrire("projets", { projets: [] }), /au moins un projet/],
};
for (let [nom, [modif, message]] of Object.entries(echecs)) {
  test(`refusé : ${nom}`, () => {
    let r = verifier(modif);
    assert.equal(r.ok, false, "aurait dû échouer");
    assert.match(r.sortie, message);
    assert.match(r.sortie, /rien n'est publié/);
  });
}

test("normaliser : vides retirés, chemins rendus relatifs, URL et textes intacts", () => {
  assert.deepEqual(
    normaliser({ a: "", b: null, c: [], d: { e: "" }, src: "/img/x.webp", cv: "/cv.pdf", url: "https://x.fr/a", t: "/ texte", n: 0, f: false }),
    { src: "img/x.webp", cv: "cv.pdf", url: "https://x.fr/a", t: "/ texte", n: 0, f: false },
  );
});

test("hébergement : redirection https et adresse remplacée seulement avec SITE_URL", () => {
  let dist = fs.mkdtempSync(path.join(os.tmpdir(), "dist-"));
  fs.writeFileSync(path.join(dist, "index.html"), '<link rel="canonical" href="https://omarhadjzekri.github.io/"><meta name="viewport" content="x">');
  fs.writeFileSync(path.join(dist, "robots.txt"), "Sitemap: https://omarhadjzekri.github.io/sitemap.xml\n");
  let r = spawnSync("node", [PREP, dist], { encoding: "utf8", env: { ...process.env, SITE_URL: "", INDEXER: "" } });
  assert.equal(r.status, 0, r.stderr);
  assert.match(fs.readFileSync(path.join(dist, ".htaccess"), "utf8"), /pas de redirection/);
  assert.match(fs.readFileSync(path.join(dist, "index.html"), "utf8"), /omarhadjzekri\.github\.io/);
  r = spawnSync("node", [PREP, dist], { encoding: "utf8", env: { ...process.env, SITE_URL: "https://www.omar-test.fr", INDEXER: "non" } });
  assert.equal(r.status, 0, r.stderr);
  let h = fs.readFileSync(path.join(dist, ".htaccess"), "utf8");
  assert.match(h, /RewriteCond %\{HTTP_HOST\} !\^www\\\.omar-test\\\.fr\$ \[NC\]/);
  assert.match(h, /RewriteRule \^\(\.\*\)\$ https:\/\/www\.omar-test\.fr\/\$1 \[R=301,L\]/);
  assert.match(fs.readFileSync(path.join(dist, "index.html"), "utf8"), /https:\/\/www\.omar-test\.fr\/.*noindex/s);
  assert.equal(fs.readFileSync(path.join(dist, "robots.txt"), "utf8"), "User-agent: *\nDisallow: /\n");
  r = spawnSync("node", [PREP, dist], { encoding: "utf8", env: { ...process.env, SITE_URL: "www.sans-https.fr" } });
  assert.notEqual(r.status, 0);
  fs.rmSync(dist, { recursive: true, force: true });
});
