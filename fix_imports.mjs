import fs from 'fs';
import path from 'path';

function findAndReplace(dir, searchRegex, replacement) {
    const files = fs.readdirSync(dir);
    for (const file of files) {
        const fullPath = path.join(dir, file);
        if (fs.statSync(fullPath).isDirectory() && file !== 'node_modules' && file !== '.git') {
            findAndReplace(fullPath, searchRegex, replacement);
        } else if (fullPath.endsWith('.ts') || fullPath.endsWith('.tsx')) {
            let content = fs.readFileSync(fullPath, 'utf8');
            const original = content;
            content = content.replace(searchRegex, replacement);
            if (content !== original) {
                fs.writeFileSync(fullPath, content, 'utf8');
                console.log(`Updated imports in ${fullPath}`);
            }
        }
    }
}

const rootDir = process.cwd();
const srcDir = path.join(rootDir, 'src');

findAndReplace(srcDir, /from ['"](\.\.\/)*components\//g, "from '@/components/");
findAndReplace(srcDir, /from ['"](\.\.\/)*pages\//g, "from '@/pages/");
findAndReplace(srcDir, /from ['"](\.\.\/)*services\//g, "from '@/services/");
findAndReplace(srcDir, /from ['"](\.\.\/)*utils\//g, "from '@/utils/");
findAndReplace(srcDir, /from ['"](\.\.\/)*contexts\//g, "from '@/contexts/");
findAndReplace(srcDir, /from ['"](\.\.\/)*hooks\//g, "from '@/hooks/");
findAndReplace(srcDir, /from ['"](\.\.\/)*src\/([^'"]+)['"]/g, "from '@/$2'");
