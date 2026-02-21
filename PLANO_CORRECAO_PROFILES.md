# Plano de Correção — Erro "Algo deu errado" na página Profiles

**Data:** 18/02/2025  
**Problema:** Ao clicar em "Quem está assistindo?" ou ao abrir a página de perfis, aparece a mensagem "Algo deu errado".

---

## 1. Diagnóstico — Causa raiz identificada

### 1.1 Incompatibilidade de schema (causa principal)

O `profileService.ts` espera colunas que **não existem** na tabela `user_profiles` do banco:

| Coluna no código | Existe no banco? | Uso |
|------------------|------------------|-----|
| `avatar_url` | ✅ Sim | SELECT, INSERT |
| `avatar_color` | ❌ **Não** | INSERT, UPDATE — **causa erro** |
| `parental_rating` | ❌ **Não** | INSERT, UPDATE — **causa erro** |
| `parental_pin` | ❌ **Não** | INSERT, UPDATE — **causa erro** |
| `parental_enabled` | ❌ **Não** | INSERT, UPDATE — **causa erro** |
| `maturity_level` | ❌ **Não** | INSERT, UPDATE — **causa erro** |
| `is_main` | ✅ Sim (só no banco) | Não usado no código |

**Schema atual do banco (confirmado via Supabase):**
```
id, user_id, name, avatar_url, is_kids, is_main, created_at, updated_at
```

**O que o `createProfile` tenta inserir:**
```
user_id, name, avatar_url, avatar_color, is_kids, parental_rating, 
parental_pin, parental_enabled, maturity_level
```

**Resultado:** O `INSERT` falha com erro de coluna inexistente. O `handleSaveProfile` captura o erro, mas em cenários de criação/edição o fluxo pode propagar exceção ou deixar o app em estado inconsistente.

### 1.2 Outras causas possíveis (menor probabilidade)

| Causa | Probabilidade | Impacto |
|------|---------------|---------|
| `user` nulo em race condition | Média | Profiles renderiza antes do Auth; `loadProfiles` retorna cedo |
| RLS bloqueando query | Baixa | Políticas existem; `safe_auth_uid()` está definido |
| Timeout em `getProfiles` (10s) | Baixa | `catch` retorna `[]` |
| `useSpatialNav` fora de provider | Muito baixa | Profiles está dentro de `SpatialNavProvider` |

### 1.3 Fluxo de erro

1. Usuário clica em "Quem está assistindo?" → navega para `Page.PROFILES`
2. `Profiles` monta → `loadProfiles` executa → `getProfiles(user.id)` → **SELECT funciona** (colunas extras são ignoradas)
3. `mapDBToProfile` usa fallbacks para colunas ausentes → **OK**
4. **Cenário de crash:** Usuário clica em "Adicionar perfil" → preenche → "Salvar" → `createProfile` → **INSERT falha** (colunas inexistentes)
5. Ou: crash no **primeiro render** se algum dado retornado for malformado (ex.: `profile.id` ou `profile.name` undefined em `key` ou em acesso)

---

## 2. Plano de correção (ordem de execução)

### Fase 1 — Alinhar schema do banco (prioridade alta)

**Objetivo:** Garantir que `user_profiles` tenha as colunas usadas pelo `profileService`.

**Ação:** Criar migration para adicionar colunas faltantes.

```sql
-- Migration: add_profile_columns
ALTER TABLE public.user_profiles 
  ADD COLUMN IF NOT EXISTS avatar_color TEXT DEFAULT 'bg-blue-600',
  ADD COLUMN IF NOT EXISTS parental_rating TEXT DEFAULT 'L',
  ADD COLUMN IF NOT EXISTS parental_pin TEXT,
  ADD COLUMN IF NOT EXISTS parental_enabled BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS maturity_level INTEGER DEFAULT 18;
```

**Arquivo:** `supabase/migrations/YYYYMMDD_add_profile_columns.sql`

---

### Fase 2 — Adaptar profileService ao schema real (fallback)

**Objetivo:** Se a migration não puder ser aplicada imediatamente, o código deve funcionar com o schema atual.

**Ações em `services/profileService.ts`:**

1. **createProfile:** Inserir apenas colunas que existem no banco:
   - Manter: `user_id`, `name`, `avatar_url`, `is_kids`
   - Inserir `avatar_color`, `parental_rating`, etc. **somente se existirem** (ou usar migration)

2. **updateProfile:** Mesmo critério — só incluir no payload colunas que existem.

3. **mapDBToProfile:** Já defensivo (usa `||` e `??`). Garantir que `data.id` e `data.name` existam antes de retornar.

---

### Fase 3 — Proteções em Profiles.tsx

**Objetivo:** Evitar crash no render e melhorar feedback de erro.

**Ações:**

1. **Guard para `user` nulo:**
   ```tsx
   if (!user?.id) {
     return <div className="...">Carregando sessão...</div>;
   }
   ```

2. **Estado de erro em `loadProfiles`:**
   - Adicionar `error` e `setError`
   - Em `catch`, chamar `setError(err)` e exibir mensagem + botão "Tentar novamente"

3. **Feedback em `handleSaveProfile` e `handleDeleteProfile`:**
   - Em caso de erro, mostrar toast ou mensagem inline (ex.: "Não foi possível salvar. Tente novamente.")

4. **Validação de `profile` no render:**
   - Garantir `key={profile?.id ?? idx}` e `profile?.name` com fallback

---

### Fase 4 — ErrorBoundary e mensagens

**Objetivo:** Diferenciar erro global ("Algo deu errado") de erro na seção Profiles.

**Status atual:**
- Profiles já está dentro de `ErrorBoundary` com `SectionErrorFallback`
- Se o usuário vê "Algo deu errado", o erro está no **ErrorBoundary raiz** (index.tsx), ou seja, fora do ErrorBoundary de Profiles

**Ação:** Verificar se o erro ocorre em componente pai (ex.: `LegacyAppInner`, `SpatialNavProvider`). Se sim, o ErrorBoundary de Profiles não o captura.

**Sugestão:** Adicionar um ErrorBoundary mais próximo da raiz, envolvendo `LegacyAppInner`, para capturar erros antes do ErrorBoundary global.

---

### Fase 5 — Verificação e testes

1. **Console:** Abrir DevTools → Console ao reproduzir o erro e anotar a mensagem exata.
2. **Network:** Verificar chamadas ao Supabase (status 400, 403, 500).
3. **Teste manual:** Login → Profiles → Adicionar perfil → Salvar.
4. **Teste manual:** Login → Menu perfil → "Quem está assistindo?".

---

## 3. Arquivos a modificar

| Arquivo | Alterações |
|---------|------------|
| `supabase/migrations/` | Nova migration `add_profile_columns.sql` |
| `services/profileService.ts` | `createProfile` e `updateProfile` — inserir apenas colunas existentes OU usar schema após migration |
| `pages/Profiles.tsx` | Guard `user`, estado de erro, feedback em save/delete |
| `App.tsx` | (Opcional) ErrorBoundary adicional para LegacyAppInner |

---

## 4. Resumo executivo

| Item | Ação |
|------|------|
| **Causa principal** | Schema do banco sem colunas `avatar_color`, `parental_rating`, etc. |
| **Solução rápida** | Aplicar migration para adicionar colunas |
| **Solução defensiva** | Adaptar `createProfile`/`updateProfile` para usar só colunas existentes |
| **Proteção extra** | Guard `user`, estado de erro e feedback em Profiles |

---

## 5. Comandos para aplicar a migration

```bash
# Via Supabase CLI (se configurado)
supabase db push

# Ou via SQL direto no Supabase Dashboard
# (SQL Editor → colar o conteúdo da migration)
```

---

## 6. Próximos passos sugeridos

1. Aplicar a migration no Supabase (Fase 1).
2. Implementar as alterações em `profileService` e `Profiles` (Fases 2 e 3).
3. Reproduzir o fluxo e verificar se o erro desaparece.
4. Se o erro persistir, usar o console para identificar a causa exata.
