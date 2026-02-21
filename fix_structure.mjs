import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const dirsToMove = ['pages', 'components', 'services', 'contexts', 'hooks', 'layouts', 'utils'];
const filesToMove = ['App.tsx', 'AdminRoutes.tsx', 'types.ts', 'index.tsx'];

function copyRecursiveSync(src, dest) {
    const exists = fs.existsSync(src);
    const stats = exists && fs.statSync(src);
    const isDirectory = exists && stats.isDirectory();
    if (isDirectory) {
        if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
        fs.readdirSync(src).forEach((childItemName) => {
            copyRecursiveSync(path.join(src, childItemName), path.join(dest, childItemName));
        });
    } else {
        fs.copyFileSync(src, dest);
    }
}

console.log('Movendo diretórios para src/ ...');
for (const d of dirsToMove) {
    const srcDir = path.join(__dirname, d);
    const destDir = path.join(__dirname, 'src', d);
    if (fs.existsSync(srcDir)) {
        copyRecursiveSync(srcDir, destDir);
        fs.rmSync(srcDir, { recursive: true, force: true });
        console.log(`- Diretório ${d} movido para src/`);
    }
}

console.log('Movendo arquivos fonte para src/ ...');
for (const f of filesToMove) {
    const srcFile = path.join(__dirname, f);
    const destFile = path.join(__dirname, 'src', f);
    if (fs.existsSync(srcFile)) {
        fs.copyFileSync(srcFile, destFile);
        fs.rmSync(srcFile);
        console.log(`- Arquivo ${f} movido para src/`);
    }
}

console.log('Estrutura consolidada com sucesso para a pasta src/!');
