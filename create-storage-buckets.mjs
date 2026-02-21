/**
 * create-storage-buckets.mjs — Cria buckets no Supabase Storage via REST API
 * Requer: SUPABASE_SERVICE_ROLE_KEY no .env (Dashboard → Settings → API → service_role)
 * Uso: node create-storage-buckets.mjs
 */

import './loadEnv.mjs';

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('❌ Defina VITE_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env');
  console.error('   Service role: Dashboard → Project Settings → API → service_role (secret)');
  console.error('   A anon key não tem permissão para criar buckets.');
  process.exit(1);
}

const BUCKETS = [
  { name: 'posters', public: true },
  { name: 'backdrops', public: true },
  { name: 'logos', public: true },
];

async function createBucket(name, isPublic) {
  const res = await fetch(`${SUPABASE_URL}/storage/v1/bucket`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${SERVICE_ROLE_KEY}`,
      'apikey': SERVICE_ROLE_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ name, public: isPublic }),
  });

  if (res.ok) {
    console.log(`✅ Bucket "${name}" criado`);
    return true;
  }
  const err = await res.text();
  if (err.includes('already exists') || err.includes('duplicate')) {
    console.log(`⏭️ Bucket "${name}" já existe`);
    return true;
  }
  console.error(`❌ Bucket "${name}": ${err}`);
  return false;
}

async function main() {
  console.log('🪣 Criando buckets no Supabase Storage...\n');

  for (const { name, public: isPublic } of BUCKETS) {
    await createBucket(name, isPublic);
  }

  console.log('\n🏁 Concluído. Rode: npm run seed:banner');
}

main().catch(err => {
  console.error('💥', err);
  process.exit(1);
});
