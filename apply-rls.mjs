/**
 * apply-rls.mjs — Aplica RLS via Supabase Management API
 * Requer: SUPABASE_ACCESS_TOKEN no ambiente
 * Uso: node apply-rls.mjs
 */

const PROJECT_REF = 'ugjnylhmjkyagnyxvenk';
const ACCESS_TOKEN = process.env.SUPABASE_ACCESS_TOKEN;

if (!ACCESS_TOKEN) {
    console.error('❌ SUPABASE_ACCESS_TOKEN não definido.');
    console.error('   Obtenha em: https://supabase.com/dashboard/account/tokens');
    console.error('   Execute: $env:SUPABASE_ACCESS_TOKEN="seu_token"; node apply-rls.mjs');
    process.exit(1);
}

const SQL = `
ALTER TABLE watch_progress ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "watch_progress_select_own" ON watch_progress;
DROP POLICY IF EXISTS "watch_progress_insert_own" ON watch_progress;
DROP POLICY IF EXISTS "watch_progress_update_own" ON watch_progress;
DROP POLICY IF EXISTS "watch_progress_delete_own" ON watch_progress;
CREATE POLICY "watch_progress_select_own" ON watch_progress FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "watch_progress_insert_own" ON watch_progress FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "watch_progress_update_own" ON watch_progress FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "watch_progress_delete_own" ON watch_progress FOR DELETE USING (auth.uid() = user_id);

ALTER TABLE payment_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "payment_settings_no_public_read" ON payment_settings;
CREATE POLICY "payment_settings_no_public_read" ON payment_settings FOR SELECT USING (false);

ALTER TABLE app_config ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "app_config_public_read" ON app_config;
DROP POLICY IF EXISTS "app_config_no_public_write" ON app_config;
CREATE POLICY "app_config_public_read" ON app_config FOR SELECT USING (true);
CREATE POLICY "app_config_no_public_write" ON app_config FOR INSERT WITH CHECK (false);

ALTER TABLE catalog_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "catalog_settings_public_read" ON catalog_settings;
DROP POLICY IF EXISTS "catalog_settings_no_public_write" ON catalog_settings;
CREATE POLICY "catalog_settings_public_read" ON catalog_settings FOR SELECT USING (true);
CREATE POLICY "catalog_settings_no_public_write" ON catalog_settings FOR INSERT WITH CHECK (false);
`;

async function applySQL() {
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
        console.log('✅ RLS aplicado com sucesso!');
        console.log(text);
    } else {
        console.error(`❌ Erro ${res.status}: ${text}`);
    }
}

applySQL().catch(console.error);
