/**
 * loadEnv.mjs — Carrega .env da raiz do projeto
 * Garante que scripts e operações de banco usem apenas o .env da raiz local.
 * Uso: import './loadEnv.mjs' (ou '../loadEnv.mjs' se estiver em scripts/)
 */
import { config } from 'dotenv';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname);
config({ path: resolve(root, '.env') });
