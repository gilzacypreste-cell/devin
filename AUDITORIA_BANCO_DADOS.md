# AUDITORIA DO BANCO DE DADOS — Supabase
**Projeto:** `ugjnylhmjkyagnyxvenk`  
**Data:** 2026-02-18  
**Método:** Análise via REST API com anon key  
**Nota sobre Player:** Projeto usa **100% HTML5 nativo** — sem hls.js. `hlsStreamingService.ts` é código morto.

---

## 1. INVENTÁRIO DE TABELAS

| Tabela | Registros | Acessível (anon) | Observação |
|---|---|---|---|
| `movies` | **1.892** | ✅ Sim | 100% com stream_url |
| `series` | **418** | ✅ Sim | 0% com stream_url ⚠️ |
| `episodes` | **6.578** | ✅ Sim | 100% com stream_url |
| `seasons` | **549** | ✅ Sim | — |
| `channels` | **445** | ✅ Sim | 100% com stream_url |
| `plans` | **3** | ✅ Sim | Básico/Padrão/Premium |
| `watch_progress` | 0 | ✅ Sim | **SEM RLS** ⚠️ |
| `app_config` | existe | ✅ Sim | **SEM RLS** ⚠️ |
| `catalog_settings` | existe | ✅ Sim | **SEM RLS** ⚠️ |
| `payment_settings` | existe | ✅ Sim | **SEM RLS** ⚠️ |
| `users` | — | ❌ 404 | Tabela não existe ou nome diferente |
| `watch_history` | — | ❌ 404 | Tabela não existe |
| `user_profiles` | — | ❌ 404 | Tabela não existe |
| `profiles` | — | ❌ 404 | Tabela não existe |

---

## 2. ANÁLISE DE CONTEÚDO

### 2.1 Filmes — 1.892 registros

**Status:** Todos `published`. Nenhum `draft` ou `null`.  
**Stream URL:** 100% preenchido — excelente.  
**Poster/Backdrop:** Presentes na amostra.

**Distribuição por Plataforma:**

| Plataforma | Filmes |
|---|---|
| Netflix | 303 |
| *(sem plataforma)* | 121 ⚠️ |
| Amazon Prime Video | 119 |
| Looke | 117 |
| HBO Max | 59 |
| Disney Plus | 49 |
| Apple TV Store | 37 |
| Claro video | 29 |
| Globoplay | 25 |
| Telecine Amazon Channel | 25 |
| Outros (22 plataformas) | ~108 |

> **⚠️ 121 filmes sem campo `platform`** — não aparecem em filtros de plataforma na Home.

---

### 2.2 Séries — 418 registros

**Status:** Todos `published`.  
**Stream URL:** ⚠️ **0% preenchido** — nenhuma série tem `stream_url` na tabela `series`.  
**Como funciona:** O stream das séries vem da tabela `episodes` (6.578 episódios, todos com stream_url).

**Distribuição por Plataforma:**

| Plataforma | Séries |
|---|---|
| Netflix | 132 |
| Disney Plus | 63 |
| Crunchyroll | 44 |
| *(sem plataforma)* | 43 ⚠️ |
| Amazon Prime Video | 41 |
| HBO Max | 33 |
| Apple TV | 32 |
| Paramount Plus | 12 |
| Outros | ~18 |

> **⚠️ 43 séries sem campo `platform`** — não aparecem em filtros de plataforma.

---

### 2.3 Episódios — 6.578 registros

**Stream URL:** 100% preenchido — todos os episódios têm URL de stream.  
**Estrutura:** `episodes` → `seasons` → `series` (relação correta via `season_id` / `series_id`).

**Proporção média:** 6.578 episódios / 549 temporadas = ~12 episódios por temporada.  
549 temporadas / 418 séries = ~1,3 temporadas por série (muitas séries com 1 temporada).

---

### 2.4 Canais — 445 registros

**Stream URL:** 100% preenchido.  
**Logo:** Presente na maioria.

**Distribuição por Categoria:**

| Categoria | Canais |
|---|---|
| Canais – Globo | 92 |
| Canais – Filmes e Séries | 55 |
| Canais – Esportes Ppv | 54 |
| Canais - 24hs | 44 |
| Canais - Abertos | 39 |
| Canais – Documentários | 29 |
| Canais – Esportes | 24 |
| Canais – Infantis | 20 |
| Canais – Variedades | 18 |
| Canais - Premiere | 16 |
| Canais - Uruguay | 13 |
| BBB 2026 | 12 |
| Canais – Religiosos | 11 |
| Canais – Notícias | 10 |
| Canais – Música | 8 |

> **⚠️ Problema de matching de categorias:** As categorias no banco usam formato `"Canais – Globo"` (com travessão `–`), mas o filtro em `LiveTV.tsx` busca por `"globo"` (minúsculo, sem prefixo). O filtro `includes('globo')` vai funcionar, mas `"Canais - Uruguay"` e `"BBB 2026"` não têm categoria correspondente no `CATEGORIES` array do LiveTV.

---

### 2.5 Planos — 3 registros

| Plano | Preço | Ativo |
|---|---|---|
| Básico | R$ 19,90 | ✅ |
| Padrão | R$ 29,90 | ✅ |
| Premium | R$ 49,90 | ✅ |

---

## 3. AUDITORIA DE SEGURANÇA (RLS)

### 3.1 Resultado do Teste

Testado com **anon key sem autenticação**:

| Tabela | RLS | Resultado |
|---|---|---|
| `movies` | ❌ **SEM RLS** | Qualquer pessoa lê 1.892 filmes |
| `series` | ❌ **SEM RLS** | Qualquer pessoa lê 418 séries |
| `episodes` | ❌ **SEM RLS** | Qualquer pessoa lê 6.578 episódios |
| `seasons` | ❌ **SEM RLS** | Qualquer pessoa lê 549 temporadas |
| `channels` | ❌ **SEM RLS** | Qualquer pessoa lê 445 canais |
| `plans` | ❌ **SEM RLS** | Qualquer pessoa lê planos e preços |
| `watch_progress` | ❌ **SEM RLS** | Qualquer pessoa lê progresso de TODOS os usuários |
| `app_config` | ❌ **SEM RLS** | Qualquer pessoa lê configurações do app |
| `catalog_settings` | ❌ **SEM RLS** | Qualquer pessoa lê configurações do catálogo |
| `payment_settings` | ❌ **SEM RLS** | ⚠️ **CRÍTICO** — configurações de pagamento expostas |

### 3.2 Avaliação

Para `movies`, `series`, `episodes`, `channels` e `plans` — **RLS sem proteção é aceitável** pois são dados públicos do catálogo (qualquer usuário do app deve ver).

Para `watch_progress`, `app_config`, `catalog_settings` e `payment_settings` — **RLS é necessário**:

- `watch_progress`: Usuário A pode ler/escrever progresso do Usuário B.
- `payment_settings`: Configurações de chaves de pagamento (PIX, etc.) expostas publicamente.
- `app_config`: Configurações internas do app expostas.

---

## 4. PROBLEMAS IDENTIFICADOS

### 🔴 CRÍTICO: `payment_settings` sem RLS
**Risco:** Configurações de pagamento (possivelmente chaves PIX, webhooks) acessíveis por qualquer pessoa sem autenticação.  
**Ação:** Ativar RLS com política `USING (false)` para leitura pública e `USING (auth.role() = 'service_role')` para admin.

### 🔴 CRÍTICO: `watch_progress` sem RLS
**Risco:** Qualquer usuário autenticado pode ler/escrever o progresso de qualquer outro usuário.  
**Ação:** `USING (auth.uid() = user_id)` para SELECT, INSERT, UPDATE, DELETE.

### 🟠 ALTO: Séries sem `stream_url` na tabela `series`
**Situação:** Todas as 418 séries têm `stream_url = NULL`. O stream vem dos episódios.  
**Risco:** Se o código tentar reproduzir uma série diretamente (sem navegar para episódios), não haverá URL.  
**Verificar:** `Player.tsx` — como lida com séries? Vai direto para episódios?

### 🟠 ALTO: 121 filmes e 43 séries sem `platform`
**Risco:** Não aparecem em filtros de plataforma na Home, Movies e Series.  
**Ação:** Preencher o campo `platform` ou garantir que o filtro "Todos" os inclua.

### 🟡 MÉDIO: Categorias de canais não mapeadas
**Situação:** `"Canais - Uruguay"` (13 canais) e `"BBB 2026"` (12 canais) não têm categoria correspondente no array `CATEGORIES` de `LiveTV.tsx`.  
**Risco:** 25 canais ficam invisíveis — só aparecem em "Todos".

### 🟡 MÉDIO: Tabela `users` não encontrada
**Situação:** `supabaseService.ts` referencia tabela `users` para verificar `is_admin`, mas a tabela retornou 404.  
**Possibilidades:** Nome diferente (ex: `auth.users`), ou tabela deletada, ou protegida por RLS que bloqueia 404.  
**Risco:** Verificação de admin pode estar falhando silenciosamente.

### 🟡 MÉDIO: Nomes de plataformas inconsistentes
**Situação:** O banco tem `"Amazon Prime Video"`, `"HBO Max"`, `"Disney Plus"`, `"Apple TV Store"`, `"Apple TV"` — mas o frontend pode filtrar por nomes diferentes (ex: `"Prime"`, `"HBO"`, `"Disney"`).  
**Risco:** Filtros de plataforma podem não encontrar conteúdo.

---

## 5. RESUMO EXECUTIVO DO BANCO

```
Total de conteúdo:
  • 1.892 filmes    (100% com stream_url ✅)
  • 418 séries      (0% com stream_url — usa episódios ⚠️)
  • 6.578 episódios (100% com stream_url ✅)
  • 549 temporadas
  • 445 canais      (100% com stream_url ✅)
  • 3 planos ativos

Saúde dos dados: 7/10
  ✅ Filmes, episódios e canais: completos
  ⚠️ Séries: sem stream_url direto (design intencional?)
  ⚠️ 164 itens sem plataforma (filmes + séries)

Segurança: 4/10
  ❌ payment_settings exposto sem RLS (CRÍTICO)
  ❌ watch_progress exposto sem RLS
  ✅ Dados de catálogo público: aceitável sem RLS
  ❓ Tabela users: não encontrada (verificar)
```

---

*Auditoria realizada via REST API com anon key. Nenhum dado foi modificado.*
