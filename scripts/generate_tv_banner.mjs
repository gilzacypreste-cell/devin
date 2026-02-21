import sharp from 'sharp';
import path from 'path';

const logoPath = 'C:/Users/Fabricio/Documents/importante/top/projetolimpo/redx---spatial-streaming/redx-clean/public/logored.png';
const outputPath = 'C:/Users/Fabricio/Documents/importante/top/projetolimpo/redx---spatial-streaming/redx-clean/android/app/src/main/res/drawable/ic_launcher_tv.webp';

async function generateBanner() {
    try {
        console.log('Gerando ícone de TV Box...');

        // Fundo vermelho 320x180
        const background = await sharp({
            create: {
                width: 320,
                height: 180,
                channels: 4,
                background: { r: 229, g: 9, b: 20, alpha: 1 } // Vermelho REDX
            }
        });

        // Logo redimensionada para caber com margem
        const logo = await sharp(logoPath)
            .resize({
                width: 240, // Deixar margem lateral
                height: 100, // Deixar margem vertical
                fit: 'inside'
            })
            .toBuffer();

        // Compositar logo no centro
        await background
            .composite([{ input: logo, gravity: 'center' }])
            .webp({ quality: 90 })
            .toFile(outputPath);

        console.log('✓ Ícone retangular gerado com sucesso em:', outputPath);
    } catch (err) {
        console.error('✗ Erro ao gerar ícone:', err);
    }
}

generateBanner();
