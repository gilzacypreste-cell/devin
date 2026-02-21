/**
 * generateTvBanner.mjs
 * Gera banner retangular 1280x720 para launcher Smart TV a partir de redx.png
 * Formato usado nas Smart TVs (Netflix, Prime Video, etc.)
 */
import sharp from 'sharp';
import { readFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const SRC = join(ROOT, 'public', 'redx.png');
const OUT_DIR = join(ROOT, 'android', 'app', 'src', 'main', 'res', 'drawable');
const OUT = join(OUT_DIR, 'ic_launcher_tv.png');

const BANNER_WIDTH = 1280;
const BANNER_HEIGHT = 720;

async function main() {
  if (!existsSync(SRC)) {
    console.error('❌ public/redx.png não encontrado');
    process.exit(1);
  }

  if (!existsSync(OUT_DIR)) {
    mkdirSync(OUT_DIR, { recursive: true });
  }

  const img = sharp(readFileSync(SRC));
  const meta = await img.metadata();

  // Logo ocupa ~60% da altura para destaque (como Netflix, Prime na TV)
  const logoHeight = Math.floor(BANNER_HEIGHT * 0.6);
  const logoWidth = Math.floor(logoHeight * ((meta.width || 1) / (meta.height || 1)));

  const resized = await img
    .resize(Math.min(logoWidth, BANNER_WIDTH - 80), logoHeight, { fit: 'contain' })
    .toBuffer();

  const resizedMeta = await sharp(resized).metadata();
  const w = resizedMeta.width || logoWidth;
  const h = resizedMeta.height || logoHeight;
  const left = Math.floor((BANNER_WIDTH - w) / 2);
  const top = Math.floor((BANNER_HEIGHT - h) / 2);

  // Fundo roxo escuro (como no logo REDX)
  await sharp({
    create: {
      width: BANNER_WIDTH,
      height: BANNER_HEIGHT,
      channels: 3,
      background: { r: 45, g: 25, b: 65 }
    }
  })
    .composite([{ input: resized, left, top }])
    .png()
    .toFile(OUT);

  console.log(`✅ Banner TV gerado: ${OUT}`);
  console.log(`   Dimensões: ${BANNER_WIDTH}x${BANNER_HEIGHT} (formato Smart TV)`);
}

main().catch(err => {
  console.error('💥', err);
  process.exit(1);
});
