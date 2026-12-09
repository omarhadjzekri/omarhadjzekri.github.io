/**
 * Prépare dist/ pour un hébergement Apache (OVH), après « vite build » :
 *  - dist/.htaccess depuis scripts/htaccess.txt ;
 *  - pour chaque page avec du script ou du style intégré (maquettes privées),
 *    un .htaccess dans son dossier qui autorise ces blocs par empreinte (CSP) ;
 *  - si SITE_URL est renseignée (ex. https://www.domaine.fr) : redirection https,
 *    et l'adresse remplace celle de GitHub Pages dans index.html, robots.txt, sitemap.xml.
 *  - si INDEXER vaut « non » : robots.txt et une balise meta interdisent l'indexation (site de test).
 *
 * Usage : SITE_URL=… INDEXER=non node scripts/preparer-hebergement.mjs [dist]
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const DIST = path.resolve(process.argv[2] || "dist");
const ANCIENNE = "https://omarhadjzekri.github.io/";
const siteUrl = (process.env.SITE_URL || "").trim().replace(/\/?$/, "/");
const avecUrl = siteUrl !== "/";

if (avecUrl && !/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\/$/i.test(siteUrl)) {
  console.error(`✗ SITE_URL « ${process.env.SITE_URL} » doit ressembler à https://www.domaine.fr`);
  process.exit(1);
}

// 1. .htaccess principal
let redirection = "# (pas de redirection : variable SITE_URL absente)";
if (avecUrl) {
  let hote = new URL(siteUrl).host.replace(/\./g, "\\.");
  redirection = [
    "RewriteEngine On",
    "RewriteCond %{HTTPS} off [OR]",
    `RewriteCond %{HTTP_HOST} !^${hote}$ [NC]`,
    `RewriteRule ^(.*)$ ${siteUrl}$1 [R=301,L]`,
  ].join("\n");
}
let modele = fs.readFileSync(new URL("./htaccess.txt", import.meta.url), "utf8");
fs.writeFileSync(path.join(DIST, ".htaccess"), modele.replace("{{REDIRECTION}}", redirection));

// 2. Pages avec blocs <script>/<style> intégrés : CSP par empreinte dans leur dossier
function* pages(dossier) {
  for (let e of fs.readdirSync(dossier, { withFileTypes: true })) {
    let chemin = path.join(dossier, e.name);
    if (e.isDirectory()) yield* pages(chemin);
    else if (e.name.endsWith(".html")) yield chemin;
  }
}
const empreinte = (t) => `'sha256-${crypto.createHash("sha256").update(t, "utf8").digest("base64")}'`;
for (let page of pages(DIST)) {
  if (path.dirname(page) === DIST) continue;
  let html = fs.readFileSync(page, "utf8");
  let scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*type="application\/(?:ld\+)?json")[^>]*>([\s\S]*?)<\/script>/g)].map((m) => empreinte(m[1]));
  let styles = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => empreinte(m[1]));
  if (!scripts.length && !styles.length) continue;
  let csp = `default-src 'self'; img-src 'self' data: blob:; style-src 'self' ${styles.join(" ")}; script-src 'self' ${scripts.join(" ")}; form-action 'self'; frame-ancestors 'none'; base-uri 'self'; object-src 'none'`;
  fs.writeFileSync(path.join(path.dirname(page), ".htaccess"),
    `# Produit par scripts/preparer-hebergement.mjs : autorise les blocs intégrés de cette page par empreinte.\n<IfModule mod_headers.c>\n  Header always set Content-Security-Policy "${csp.replace(/ +;/g, ";")}"\n</IfModule>\n`);
  console.log(`  CSP par empreinte : ${path.relative(DIST, page)} (${scripts.length} script(s), ${styles.length} style(s))`);
}

// 3. Adresse du site et indexation
const remplacer = (fichier, f) => {
  let chemin = path.join(DIST, fichier);
  if (fs.existsSync(chemin)) fs.writeFileSync(chemin, f(fs.readFileSync(chemin, "utf8")));
};
if (avecUrl) for (let f of ["index.html", "robots.txt", "sitemap.xml"]) remplacer(f, (t) => t.replaceAll(ANCIENNE, siteUrl));
const bloquer = (process.env.INDEXER || "").trim().toLowerCase() === "non";
if (bloquer) {
  remplacer("robots.txt", () => "User-agent: *\nDisallow: /\n");
  remplacer("index.html", (t) => t.replace('<meta name="viewport"', '<meta name="robots" content="noindex, nofollow">\n  <meta name="viewport"'));
}
console.log(`✓ Hébergement : .htaccess écrit${avecUrl ? `, adresse ${siteUrl}` : ""}, indexation ${bloquer ? "bloquée" : "inchangée"}.`);
