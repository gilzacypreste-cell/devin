import fs from 'fs';
import path from 'path';

const rootDir = process.cwd();
const srcDir = path.join(rootDir, 'src');

if (!fs.existsSync(srcDir)) fs.mkdirSync(srcDir);

// 1. Move root files
const rootFiles = ['App.tsx', 'index.tsx', 'AdminRoutes.tsx', 'types.ts'];
for (const f of rootFiles) {
    if (fs.existsSync(path.join(rootDir, f))) {
        fs.copyFileSync(path.join(rootDir, f), path.join(srcDir, f));
        try { fs.renameSync(path.join(rootDir, f), path.join(rootDir, f + '.bak')); } catch (e) { }
        console.log(`Copiado: ${f}`);
    }
}

// 2. Cleanly move components (ONLY files, avoiding recursive clones)
const compsDir = path.join(rootDir, 'components');
const targetCompsDir = path.join(srcDir, 'components');
if (!fs.existsSync(targetCompsDir)) fs.mkdirSync(targetCompsDir);

if (fs.existsSync(compsDir)) {
    const items = fs.readdirSync(compsDir);
    for (const item of items) {
        const srcPath = path.join(compsDir, item);
        if (item.endsWith('.tsx') || item.endsWith('.ts') || item.endsWith('.css')) {
            fs.copyFileSync(srcPath, path.join(targetCompsDir, item));
        } else if (item === 'Player' || item === 'VideoPlayer' || item === 'ui') {
            if (fs.statSync(srcPath).isDirectory()) {
                const destPath = path.join(targetCompsDir, item);
                if (!fs.existsSync(destPath)) fs.mkdirSync(destPath);
                const subItems = fs.readdirSync(srcPath);
                for (const sub of subItems) {
                    if (sub.endsWith('.tsx') || sub.endsWith('.ts') || sub.endsWith('.css')) {
                        fs.copyFileSync(path.join(srcPath, sub), path.join(destPath, sub));
                    }
                }
            }
        }
    }
    try { fs.renameSync(compsDir, compsDir + '_old'); } catch (e) { }
}

// 3. Move other normal dirs
const normalDirs = ['services', 'contexts', 'hooks', 'layouts', 'utils'];
for (const d of normalDirs) {
    const srcD = path.join(rootDir, d);
    const dstD = path.join(srcDir, d);
    if (fs.existsSync(srcD)) {
        if (!fs.existsSync(dstD)) fs.mkdirSync(dstD);
        const files = fs.readdirSync(srcD);
        for (const f of files) {
            const fp = path.join(srcD, f);
            if (!fs.statSync(fp).isDirectory() && (f.endsWith('.ts') || f.endsWith('.tsx') || f.endsWith('.css') || f.endsWith('.js'))) {
                fs.copyFileSync(fp, path.join(dstD, f));
            }
        }
        try { fs.renameSync(srcD, srcD + '_old'); } catch (e) { }
    }
}

console.log("Migracao concluida de forma segura!");
