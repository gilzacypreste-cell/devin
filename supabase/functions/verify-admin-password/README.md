# Verificação de senha admin (server-side)

## Deploy

```bash
supabase functions deploy verify-admin-password
```

## Configurar senha

No Supabase Dashboard: **Project Settings → Edge Functions → Secrets**

Adicione:
- `ADMIN_PASSWORD`: sua senha de admin (nunca exposta no client)

## Uso

O cliente chama `supabase.functions.invoke('verify-admin-password', { body: { password } })`.
A Edge Function compara com `ADMIN_PASSWORD` e retorna `{ ok: boolean }`.
