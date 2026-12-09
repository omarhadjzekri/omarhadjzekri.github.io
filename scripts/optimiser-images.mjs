/**
 * Réduit les photos du site construit (dist/img/), après « vite build ».
 * Une capture d'écran ou une photo de téléphone envoyée dans Pages CMS peut
 * peser plusieurs Mo : elle est remise à l'endroit (EXIF), ramenée à 2000 px de
 * large au plus et réenregistrée dans le même format, sans métadonnées (GPS…).
 * Le nom du fichier ne change pas : les chemins du contenu restent valides.
 * Les originaux dans public/ ne sont pas modifiés.
 *
 * Usage : node scripts/optimiser-images.mjs [dossier construit]
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const DOSSIER = path.resolve(process.argv[2] || "dist", "img");
const LARGEUR_MAX = 2000;
const LARGEUR_SEUIL = 2400; // en dessous (et sous POIDS_OK), on ne touche à rien
const POIDS_OK = 400 * 1024;

function* images(dossier) {
  if (!fs.existsSync(dossier)) return;
  for (let entree of fs.readdirSync(dossier, { withFileTypes: true })) {
    let chemin = path.join(dossier, entree.name);
    if (entree.isDirectory()) yield* images(chemin);
    else if (/\.(jpe?g|png|webp)$/i.test(entree.name)) yield chemin;
  }
}

let reduites = 0;
let gagne = 0;
for (let chemin of images(DOSSIER)) {
  let avant = fs.statSync(chemin).size;
  let image = sharp(chemin, { failOn: "error" });
  let { width = 0, orientation = 1 } = await image.metadata();
  if (avant <= POIDS_OK && width <= LARGEUR_SEUIL && orientation === 1) continue;
  let format = path.extname(chemin).slice(1).toLowerCase().replace("jpg", "jpeg");
  let pipeline = image.rotate().resize({ width: LARGEUR_MAX, withoutEnlargement: true });
  if (format === "jpeg") pipeline = pipeline.jpeg({ quality: 80, mozjpeg: true });
  else if (format === "png") pipeline = pipeline.png({ compressionLevel: 9, palette: true, quality: 85 });
  else pipeline = pipeline.webp({ quality: 80 });
  let sortie = await pipeline.toBuffer();
  if (sortie.length >= avant && width <= LARGEUR_MAX && orientation === 1) continue;
  fs.writeFileSync(chemin, sortie);
  reduites++;
  gagne += avant - sortie.length;
  console.log(`  ${path.relative(DOSSIER, chemin)} : ${Math.round(avant / 1024)} Ko → ${Math.round(sortie.length / 1024)} Ko`);
}
console.log(`✓ Images : ${reduites} réduite(s), ${Math.round(gagne / 1024)} Ko gagnés.`);
