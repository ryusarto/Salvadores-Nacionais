// Monta a imagem de prévia do link (WhatsApp, Instagram) com a arte do próprio jogo.
import sharp from 'sharp';
const W = 1200, H = 630, FLOOR = 612, CAST_HEIGHT = 330;
const cast = ['dney', 'majis', 'trunks', 'belga', 'franco', 'cica', 'mdep', 'chapuh', 'ryuchi'];
const background = await sharp('production/stages/belem/ui/miniatura.webp').resize(W, H, { fit: 'cover' }).modulate({ brightness: .6 }).toBuffer();
const layers = [];
for (const [i, id] of cast.entries()) {
  const file = `production/sprites/final/${id}/parado.webp`, { height } = await sharp(file).metadata();
  const cell = await sharp(file).extract({ left: 0, top: 0, width: height, height }).png().toBuffer();
  const { data, info } = await sharp(cell).trim().resize({ height: CAST_HEIGHT }).png().toBuffer({ resolveWithObject: true });
  const x = Math.round(76 + i * (W - 152) / (cast.length - 1) - info.width / 2);
  layers.push({ input: data, left: Math.max(0, Math.min(W - info.width, x)), top: FLOOR - info.height });
}
const logo = await sharp('production/ui/comic-v1/brand/logo.webp').resize({ width: 760 }).png().toBuffer({ resolveWithObject: true });
layers.push({ input: logo.data, left: Math.round((W - logo.info.width) / 2), top: 22 });
await sharp(background).composite(layers).flatten().jpeg({ quality: 84, mozjpeg: true }).toFile('src/pwa/social-card.jpg');
