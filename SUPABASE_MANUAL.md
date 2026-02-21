# O que fazer manualmente no Supabase

**Projeto:** RedX Spatial Streaming (Redflix)  
**Dashboard:** https://supabase.com/dashboard/project/ugjnylhmjkyagnyxvenk

---

## 1. Storage — Criar buckets

O script `npm run seed:banner` precisa destes buckets para enviar imagens WebP.

### Opção A: Via script (recomendado)

1. Adicione no `.env` a chave **service_role** (Dashboard → Settings → API → service_role, secret):
   ```
   SUPABASE_SERVICE_ROLE_KEY=sua_chave_service_role
   ```
2. Rode: `npm run create:buckets`
3. Depois: `npm run seed:banner`

### Opção B: Manual no Dashboard

**Caminho:** Storage → New Bucket

| Bucket     | Público | Descrição                    |
|------------|---------|------------------------------|
| `posters`  | Sim     | Posters das séries (WebP)    |
| `backdrops`| Sim    | Backdrops das séries (WebP)  |
| `logos`    | Sim     | Logos das séries (WebP)      |

Depois de criar, rode: `npm run seed:banner`

---

## 2. Edge Function — Deploy e senha admin

A função `verify-admin-password` valida a senha do admin no servidor (nunca no client).

### 2.1 Instalar Supabase CLI (se ainda não tiver)

```bash
npm install -g supabase
```

### 2.2 Login e deploy

```bash
cd c:\Users\Fabricio\Documents\importante\top\projetolimpo\redx---spatial-streaming\redx-clean

supabase login
supabase functions deploy verify-admin-password
```

### 2.3 Configurar senha no Dashboard

**Caminho:** Project Settings → Edge Functions → Secrets

1. Abra **Project Settings** (ícone de engrenagem)
2. Menu lateral: **Edge Functions**
3. Aba **Secrets**
4. Adicione:
   - **Name:** `ADMIN_PASSWORD`
   - **Value:** a senha que os admins usarão para acessar o painel (quando não tiverem role admin)

---

## 3. Verificações opcionais

### RLS (já aplicado via script)
- As políticas de RLS já foram aplicadas com `npm run apply:rls`
- Não é necessário fazer nada manualmente

### Schema (já aplicado)
- A coluna `banner_order` na tabela `series` já foi criada com `npm run apply:schema`

---

## Resumo rápido

| Item              | Onde fazer                    | Status      |
|-------------------|-------------------------------|-------------|
| Buckets Storage   | Storage → New Bucket          | Pendente    |
| Edge Function     | CLI + Dashboard Secrets       | Pendente    |
| RLS               | Via script `apply:rls`         | Feito       |
| banner_order      | Via script `apply:schema`      | Feito       |
