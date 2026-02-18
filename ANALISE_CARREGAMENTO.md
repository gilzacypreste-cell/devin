# Análise: Por que o app demora para carregar

## Resumo executivo

O carregamento lento é causado principalmente por:
1. **Catálogo Supabase** — busca todo o conteúdo (1000+ filmes e séries) em sequência
2. **Múltiplas requisições em série** — Auth + Config + CatalogSettings + Catalog
3. **Bundle grande** — Recharts (357KB) carregado mesmo sem ir ao Admin
4. **Fontes Google** — podem bloquear o primeiro render
5. **Timeout de 15s** — loading pode ficar até 15s se o Supabase estiver lento

---

## 1. Fluxo de carregamento inicial

```
App monta
    ├── AuthProvider: supabase.auth.getSession()     [1 req]
    ├── ConfigProvider: getAppConfig()               [1 req]
    └── LegacyAppInner: loadData()
            ├── FASE 1: localStorage cache?
            │   └── Se SIM: exibe cache (0ms) + busca frescos em background
            └── FASE 2: Se NÃO tem cache
                ├── getCatalogSettings()             [1 req]
                └── getCatalogWithFilters()
                    ├── getMoviesPaginated(1, 1000)  [1 req]
                    ├── getSeriesPaginated(1, 1000)   [1 req]
                    └── Se totalPages > 1: N requisições extras por tipo!
```

**Primeira visita (sem cache):** 4+ requisições ao Supabase, em sequência parcial.

---

## 2. Principais gargalos

### 2.1 Catálogo carrega TUDO de uma vez

**Arquivo:** `services/supabaseService.ts` → `getCatalogWithFilters`

- Busca até **1000 filmes** e **1000 séries** por página
- Se houver mais de 1000 itens, faz **várias requisições em sequência** (uma por página)
- Exemplo: 2500 filmes + 1800 séries = 3 req filmes + 2 req séries = **5 requisições** só para o catálogo

**Impacto:** Em conexões lentas ou Supabase distante, pode levar 5–15 segundos.

### 2.2 getCatalogSettings antes do catálogo

**Arquivo:** `App.tsx` linha 209

```javascript
const catalogSettings = await getCatalogSettings();  // 1ª req
const { movies, series } = await getCatalogWithFilters(filters);  // 2ª+ req
```

São duas chamadas em sequência. Poderiam ser paralelas com fallback.

### 2.3 Auth com timeout de 5 segundos

**Arquivo:** `contexts/AuthContext.tsx` linha 39

```javascript
const timeout = setTimeout(() => {
  setLoading(false);
}, 5000);
```

Se o Supabase demorar, o auth bloqueia por até 5s. A tela de Login pode ficar em loading.

### 2.4 Recharts carregado no boot

**Arquivo:** `vite.config.ts` → `manualChunks`

- `vendor-charts` (recharts) = **357 KB** (gzip: 102 KB)
- Usado apenas nas páginas Admin (Dashboard, Finance, etc.)
- Usuário comum (Home, Filmes, Séries) nunca acessa Admin, mas baixa o chunk

**Impacto:** ~100 KB extras no carregamento inicial.

### 2.5 Fontes Google

**Arquivo:** `index.html` linhas 44–46

```html
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:...">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:...">
```

- Duas famílias de fontes
- Mesmo com `media="print" onload="this.media='all'"`, há um round-trip à Google
- Em rede lenta, pode atrasar o primeiro paint

### 2.6 Loading bloqueia páginas que precisam de catálogo

**Arquivo:** `App.tsx` linha 396

```javascript
if (loading && needsCatalog) {
  return ( /* spinner "Carregando catálogo" */ );
}
```

Home, Movies, Series, Kids, MyList, Search, Details dependem do catálogo. Enquanto `loading === true`, o usuário fica no spinner.

### 2.7 Cache TTL de 30 minutos

**Arquivo:** `App.tsx` linha 138

```javascript
const CACHE_TTL = 30 * 60 * 1000; // 30 minutos
```

Após 30 min, o cache expira e o app refaz toda a carga do zero.

---

## 3. Recomendações de otimização

### Prioridade alta

| Ação | Onde | Impacto |
|------|------|---------|
| **Carregar catálogo em chunks** | `getCatalogWithFilters` | Carregar só as primeiras 100–200 entradas para a Home; o resto em background |
| **Paralelizar getCatalogSettings + getCatalogWithFilters** | `App.tsx` | Reduz 1 round-trip |
| **Lazy load Recharts** | `vite.config.ts` + imports Admin | Evita ~100 KB no carregamento inicial |
| **Reduzir timeout de Auth** | `AuthContext.tsx` | Ex.: 3s em vez de 5s |

### Prioridade média

| Ação | Onde | Impacto |
|------|------|---------|
| **Aumentar TTL do cache** | `App.tsx` | Ex.: 2h para menos recarregamentos |
| **Prefetch de fontes** | `index.html` | `rel="preload"` para fontes críticas |
| **Exibir Login/Profiles sem esperar catálogo** | Já implementado | Login e Profiles não dependem de `loading` |

### Prioridade baixa

| Ação | Onde | Impacto |
|------|------|---------|
| **Service Worker para cache offline** | Novo | Melhora em visitas repetidas |
| **Comprimir payload do Supabase** | Backend | Selecionar só campos necessários |

---

## 4. Métricas de referência (build atual)

```
dist/assets/vendor-charts-DAzzzpRi.js    357.84 kB  (gzip: 102.74 kB)
dist/assets/vendor-supabase-lHDrsOcV.js    170.16 kB  (gzip: 43.22 kB)
dist/assets/vendor-router-XmU_Epe2.js    150.76 kB  (gzip: 49.35 kB)
dist/assets/vendor-ui-B1oc6rw2.js        147.83 kB  (gzip: 47.98 kB)
dist/assets/index-bjHORr8O.js             97.20 kB  (gzip: 29.11 kB)
```

O chunk principal + vendors somam ~900 KB (gzip). O `vendor-charts` representa ~11% do total e não é necessário na primeira tela.

---

## 5. Otimizações já implementadas ✅

1. **Carregamento progressivo** — Primeiros 300 itens carregam rápido; o resto em background.
2. **Paralelização** — `getCatalogSettings` e `getCatalogWithFilters` rodam em paralelo.
3. **Auth timeout** — Reduzido de 5s para 3s.
4. **Cache TTL** — Aumentado de 30 min para 2 horas.
5. **Filtros locais** — Após buscar com filtros padrão, aplica `catalogSettings` localmente (evita 2ª requisição).

## 6. Próximos passos sugeridos

1. Recharts já está lazy (só carrega ao acessar Admin).
2. Considerar Service Worker para cache offline em visitas repetidas.
