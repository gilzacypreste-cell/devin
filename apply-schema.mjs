/**
 * apply-schema.mjs — Aplica migrations via Supabase Management API
 * Carrega .env da raiz. Requer SUPABASE_ACCESS_TOKEN.
 * Uso: npm run apply:schema
 */

import './loadEnv.mjs';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || '';
const PROJECT_REF = SUPABASE_URL.match(/https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1] || 'ugjnylhmjkyagnyxvenk';
const ACCESS_TOKEN = process.env.SUPABASE_ACCESS_TOKEN;

if (!ACCESS_TOKEN) {
  console.error('❌ SUPABASE_ACCESS_TOKEN não definido.');
  process.exit(1);
}

const SQL = `
ALTER TABLE public.series ADD COLUMN IF NOT EXISTS banner_order INTEGER;
CREATE INDEX IF NOT EXISTS idx_series_banner_order ON public.series(banner_order) WHERE banner_order IS NOT NULL;
`;

async function apply() {
  const url = `https://api.supabase.com/v1/projects/${PROJECT_REF}/database/query`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${ACCESS_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query: SQL }),
  });

  const text = await res.text();
  if (res.ok) {
    console.log('✅ Schema aplicado (banner_order)');
  } else {
    console.error(`❌ Erro ${res.status}: ${text}`);
    process.exit(1);
  }
}

apply().catch(err => {
  console.error('💥', err);
  process.exit(1);
});
