/**
 * Bootstrap — valida variáveis de ambiente antes de carregar o app.
 * Usa constantes injetadas pelo Vite (compatível APK/Android).
 */
declare const __SUPABASE_URL__: string;
declare const __SUPABASE_ANON_KEY__: string;

export function hasValidSupabaseEnv(): boolean {
  const url = typeof __SUPABASE_URL__ !== 'undefined' ? __SUPABASE_URL__ : (import.meta as any).env?.VITE_SUPABASE_URL;
  const key = typeof __SUPABASE_ANON_KEY__ !== 'undefined' ? __SUPABASE_ANON_KEY__ : (import.meta as any).env?.VITE_SUPABASE_ANON_KEY;
  return Boolean(url && key && typeof url === 'string' && typeof key === 'string');
}
