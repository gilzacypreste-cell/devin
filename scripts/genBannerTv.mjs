/**
 * Gera banner 16:9 para launcher TV Box (Leanback)
 * Formato horizontal preenche o retângulo do launcher
 */
import sharp from 'sharp';
import { readFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const DRAWABLE = join(ROOT, 'android', 'app', 'src', 'main', 'res', 'drawable');

// Fontes possíveis (ordem de prioridade)
const SOURCES = [
  join(DRAWABLE, 'ic_launcher_logo.png'),
  join(ROOT, 'public', 'logored.png'),
  join(ROOT, 'public', 'redx.png'),
];

const BANNER_WIDTH = 320;
const BANNER_HEIGHT = 180; // 16:9

async function main() {
  const srcPath = SOURCES.find(p => existsSync(p));
  if (!srcPath) {
    console.error('❌ Nenhum logo encontrado em:', SOURCES);
    process.exit(1);
  }

  if (!existsSync(DRAWABLE)) mkdirSync(DRAWABLE, { recursive: true });

  const img = sharp(readFileSync(srcPath));
  const meta = await img.metadata();
  const aspect = (meta.width || 1) / (meta.height || 1);

  // Logo preenche ~85% da largura, limitado pela altura
  const logoWidth = Math.floor(BANNER_WIDTH * 0.85);
  const logoHeight = Math.min(
    Math.floor(logoWidth / aspect),
    Math.floor(BANNER_HEIGHT * 0.85)
  );
  const finalWidth = Math.min(logoWidth, Math.floor(logoHeight * aspect));

  const resized = await img
    .resize(finalWidth, logoHeight, { fit: 'inside' })
    .toBuffer();

  const resizedMeta = await sharp(resized).metadata();
  const w = resizedMeta.width || logoWidth;
  const h = resizedMeta.height || logoHeight;
  const left = Math.floor((BANNER_WIDTH - w) / 2);
  const top = Math.floor((BANNER_HEIGHT - h) / 2);

  // Fundo vermelho REDX
  await sharp({
    create: {
      width: BANNER_WIDTH,
      height: BANNER_HEIGHT,
      channels: 4,
      background: { r: 229, g: 9, b: 20, alpha: 1 },
    },
  })
    .composite([{ input: resized, left, top }])
    .png()
    .toFile(join(DRAWABLE, 'ic_launcher_tv.png'));

  console.log('✅ Banner TV 16:9 gerado: android/.../drawable/ic_launcher_tv.png');
  console.log(`   ${BANNER_WIDTH}x${BANNER_HEIGHT} (formato horizontal)`);
}

main().catch(err => {
  console.error('💥', err);
  process.exit(1);
});
