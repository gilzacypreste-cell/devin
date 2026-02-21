const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

// Imagem fornecida pelo usuário — retangular para Smart TV launcher
const src = path.join(__dirname, '..', 'Generated Image February 14, 2026 - 7_12PM.webp');
const drawableDir = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'res', 'drawable');

// Android TV banner: 320x180 dp (xhdpi = 640x360 px)
// Leanback launcher expects a rectangular 16:9 banner
const BANNER_W = 640;
const BANNER_H = 360;

async function generate() {
  if (!fs.existsSync(src)) {
    console.error('Imagem fonte não encontrada:', src);
    process.exit(1);
  }

  if (!fs.existsSync(drawableDir)) {
    fs.mkdirSync(drawableDir, { recursive: true });
  }

  // Redimensionar a imagem do usuário para caber no banner 640x360
  // Usa "cover" para preencher completamente, cortando se necessário
  await sharp(src)
    .resize(BANNER_W, BANNER_H, { fit: 'cover' })
    .png()
    .toFile(path.join(drawableDir, 'tv_banner.png'));

  console.log(`OK: tv_banner.png (${BANNER_W}x${BANNER_H})`);

  // Also generate drawable-xhdpi version
  const xhdpiDir = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'res', 'drawable-xhdpi');
  if (!fs.existsSync(xhdpiDir)) {
    fs.mkdirSync(xhdpiDir, { recursive: true });
  }
  await sharp(src)
    .resize(BANNER_W, BANNER_H, { fit: 'cover' })
    .png()
    .toFile(path.join(xhdpiDir, 'tv_banner.png'));

  console.log(`OK: drawable-xhdpi/tv_banner.png (${BANNER_W}x${BANNER_H})`);
}

generate().catch(e => { console.error(e); process.exit(1); });
