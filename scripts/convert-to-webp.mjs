/**
 * convert-to-webp.mjs — REDX Image Optimizer
 * Converte recursivamente PNG/JPG para WebP.
 * Uso: node scripts/convert-to-webp.mjs
 */

import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const EXTENSIONS = ['.png', '.jpg', '.jpeg'];

async function walk(dir) {
    let results = [];
    const list = fs.readdirSync(dir);
    for (const file of list) {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);
        if (stat && stat.isDirectory()) {
            if (file !== 'node_modules' && file !== '.git' && file !== 'dist') {
                results = results.concat(await walk(filePath));
            }
        } else {
            if (EXTENSIONS.includes(path.extname(file).toLowerCase())) {
                results.push(filePath);
            }
        }
    }
    return results;
}

async function convert() {
    console.log('🚀 Iniciando auditoria e conversão de imagens...');
    const images = await walk(ROOT_DIR);
    console.log(`Found ${images.length} images to process.`);

    let success = 0;
    let errors = 0;

    for (const imgPath of images) {
        const ext = path.extname(imgPath);
        const webpPath = imgPath.replace(ext, '.webp');

        try {
            await sharp(imgPath)
                .webp({ quality: 80 })
                .toFile(webpPath);

            console.log(`✅ Convertido: ${path.relative(ROOT_DIR, webpPath)}`);
            success++;

            // Opcional: Remover original após conversão (comentado por segurança)
            // fs.unlinkSync(imgPath); 
        } catch (err) {
            console.error(`❌ Erro em ${imgPath}:`, err.message);
            errors++;
        }
    }

    console.log('\n--- Resultado Final ---');
    console.log(`Sucesso: ${success}`);
    console.log(`Erros: ${errors}`);
    console.log('-----------------------');
    console.log('Lembre-se de atualizar as referências no código de .png/.jpg para .webp!');
}

convert();
