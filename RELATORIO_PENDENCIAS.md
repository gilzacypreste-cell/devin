# Relatório — O que está faltando ser feito

**Data:** 18/02/2026  
**Projeto:** RedX Spatial Streaming (Redflix)  
**Última atualização:** 18/02/2026 — novas implementações aplicadas

---

## 1. Resumo

O plano de melhorias foi **quase totalmente implementado**. Última rodada implementou: cleartext condicional, retry watchdog no Player, focus persistence D-Pad, logger em streamService, Service Worker (PWA), script apply:rls.

---

## 2. 🔴 Crítico — Segurança

### 2.1 RLS no Supabase (Row Level Security) ✅ APLICADO

| Tabela | Status | Políticas |
|--------|--------|----------|
| `watch_progress` | ✅ RLS | Usuário só acessa o próprio progresso |
| `payment_settings` | ✅ RLS | Leitura bloqueada (dados sensíveis) |
| `app_config` | ✅ RLS | Leitura pública, escrita bloqueada |
| `catalog_settings` | ✅ RLS | Leitura pública, escrita bloqueada |
| `user_profiles` | ✅ RLS | Usuário só acessa/atualiza o próprio perfil |
| `seasons`, `episodes` | ✅ RLS | Leitura para autenticados, admin gerencia |
| `user_devices` | ✅ RLS | Usuário só acessa os próprios dispositivos |

**Executado:** `npm run apply:rls` via Management API (SUPABASE_ACCESS_TOKEN).

### 2.2 Cleartext HTTP (capacitor.config.ts) ✅ CORRIGIDO

- `cleartext` e `allowMixedContent` agora são `true` apenas em dev (`NODE_ENV !== 'production'`).

### 2.3 Deploy da Edge Function Admin

- A Edge Function `verify-admin-password` foi criada mas precisa ser **deployada**.
- **Ação:** `supabase functions deploy verify-admin-password` e configurar `ADMIN_PASSWORD` nos Secrets.

---

## 3. 🟠 Alto — Arquitetura e Manutenibilidade

### 3.1 God Components

| Componente | Tamanho | Ação sugerida |
|------------|---------|---------------|
| `LiveTV.tsx` | ~939 linhas | Extrair `useLiveTVController.ts`, `ChannelList`, `EPGPanel`, `ZappingOSD` |
| `Settings.tsx` | ~82 KB | Dividir em componentes por seção |
| `VOD.tsx` (admin) | ~89 KB | Modularizar por funcionalidade |

### 3.2 Estrutura de pastas

- `pages`, `components`, `services` estão na raiz, fora de `src/`.
- **Ação:** Migrar para `/src` (padrão Vite/React).

### 3.3 useSpatialNavigation

- Hook de ~837 linhas, monolítico.
- **Ação:** Quebrar em `useSpatialNavCore`, `useFocusTrap`, `useRipple`.

---

## 4. 🟡 Médio — Player e Stream

### 4.1 Retry no Player ✅ IMPLEMENTADO

- **Playing Watchdog:** Se o vídeo não disparar `playing` em 10s após `loadeddata`, chama `handleVideoError` (retry).

### 4.2 Focus persistence (D-Pad) ✅ IMPLEMENTADO

- MutationObserver detecta quando o elemento focado é removido do DOM e restaura foco em `(row, col)`.

### 4.3 Cache duplicado

- `streamService.ts` tem cache LRU próprio; `cacheService.ts` é outro sistema.
- **Ação:** Unificar ou documentar a separação de responsabilidades.

---

## 5. 🟢 Baixo — Performance e Polimento

### 5.1 Service Worker (PWA) ✅ IMPLEMENTADO

- `vite-plugin-pwa` com precache de assets, CacheFirst para imagens TMDB (7 dias).
- **Nota:** `npm audit` reporta 7 vulnerabilidades high na cadeia do vite-plugin-pwa (minimatch ReDoS). `npm audit fix --force` instalaria versão quebrada; aguardar atualização do plugin.

### 5.2 Paginação no catálogo

- `fetchAllRows` em tabelas grandes sem paginação pode causar lentidão.
- **Ação:** Implementar `limit/offset` ou cursor para o catálogo.

### 5.3 APK / Build

- Mover `vinheta.mp4` para CDN ou compactar (alvo &lt; 2MB).
- Garantir que `.zip` e `.mp4` na raiz não entrem no build.

### 5.4 Testes

- Não há testes unitários.
- **Ação:** Cobertura mínima para `streamService`, `supabaseService`, `useSpatialNavigation`.

### 5.5 Logger em mais arquivos ✅ PARCIAL

- `streamService.ts` e `supabaseService.ts` migrados para `logger`. Demais services podem ser migrados gradualmente.

### 5.6 Reduzir `any`

- Mais de 100 ocorrências de `any` em `types.ts`, services e páginas.
- **Ação:** Criar interfaces e substituir gradualmente.

---

## 6. Checklist resumido

| Prioridade | Item | Esforço | Nota |
|------------|------|---------|------|
| 🔴 | Aplicar RLS no Supabase | — | ✅ Feito (18/02/2026) |
| 🔴 | Deploy Edge Function admin | 0,5h | `supabase functions deploy verify-admin-password` |
| 🟠 | Refatorar LiveTV.tsx | 8h | |
| 🟠 | Refatorar Settings.tsx | 4h | |
| 🟠 | Migrar pastas para /src | 2h | |
| 🟡 | Retry no Player | — | ✅ Feito |
| 🟡 | Focus persistence D-Pad | — | ✅ Feito |
| 🟢 | Service Worker | — | ✅ Feito |
| 🟢 | Paginação catálogo | 4h | |
| 🟢 | Testes unitários | 8h+ | |

---

## 7. Já implementado ✅

- **RLS aplicado no Supabase** (watch_progress, payment_settings, app_config, catalog_settings, user_profiles, seasons, episodes, user_devices)
- Script `npm run apply:rls` para aplicar RLS
- Bug Detalhes → Perfis
- Remoção components/App.tsx
- Error Boundary
- Skeleton na Home
- Preload de fontes
- INITIAL_LIMIT 200
- Logger condicional
- useSpatialNavigation cache
- Prefetch ao focar
- npm audit fix
- .env.example com placeholders
- Admin auth server-side (Edge Function criada)
