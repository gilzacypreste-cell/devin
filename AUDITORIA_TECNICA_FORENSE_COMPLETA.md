# AUDITORIA TÉCNICA FORENSE COMPLETA
## Projeto redx-clean — React + Vite + Smart TV / Android TV

**Data:** 2026-02-18  
**Especialista:** Principal Software Architect  
**Escopo:** Análise forense do erro em produção + auditoria arquitetural completa

---

# FASE 1 — ANÁLISE FORENSE DO STACK TRACE

## 1.1 O que significa esse tipo de erro minificado

O stack trace reportado:

```
Error
--- Stack ---
at Bc (App-CIM19ldY.js:32:290)
at App-CIM19ldY.js:43:1079
at eu (App-CIM19ldY.js:43:1610)
at ko (vendor-router-ekb9Pf3L.js:1:63988)
at Li (vendor-router-ekb9Pf3L.js:1:78028)
--- Component ---
at App-CIM19ldY.js:43:141114
```

**Interpretação:**

1. **Mensagem "Error"** — O erro foi lançado sem mensagem descritiva (`throw new Error()` ou `throw error` onde `error.message` está vazio). Em produção, isso oculta a causa raiz.

2. **Funções Bc, eu, ko, Li** — São identificadores minificados pelo Terser. O processo de **mangle** renomeia variáveis e funções para o menor identificador possível (a, b, c, ..., Aa, Ab, ..., Bc, eu, ko, Li) para reduzir o tamanho do bundle.

3. **App-CIM19ldY.js** — Chunk principal do app. O hash `CIM19ldY` muda a cada build (content hash para cache busting). Linhas 32 e 43 indicam que o erro ocorre no código do App ou em componentes que ele importa.

4. **vendor-router-ekb9Pf3L.js** — Chunk do React Router. O erro propaga através do ciclo de renderização do Router (match de rotas, render de componentes).

5. **Component @ 43:141114** — O React adiciona o component stack; a posição 141114 (coluna) no arquivo minificado aponta para o componente que estava renderizando quando o erro ocorreu.

## 1.2 Por que nomes como Bc, eu, ko, Li aparecem

| Identificador | Origem provável |
|---------------|-----------------|
| **Bc** | Função interna do React (ex: `renderWithHooks`, `commitRoot`) ou do App |
| **eu** | Função do React (ex: `performUnitOfWork`, `beginWork`) |
| **ko** | Função do React Router (ex: `matchRoutes`, `renderMatches`) |
| **Li** | Função do React Router (ex: `Routes`, `useRoutes`) |

O Terser usa o algoritmo de **mangle** que:
- Preserva nomes em propriedades de objetos (para não quebrar APIs)
- Renomeia funções locais e variáveis
- Gera sequências como `a`, `b`, ..., `aa`, `ab`, ..., `Bc`, `eu`, etc.

## 1.3 Como Vite + Rollup minificam o código

**Pipeline de build:**

1. **Vite** — Orquestra o build usando Rollup
2. **Rollup** — Faz tree-shaking, bundling, code splitting
3. **Terser** — Minificação final (compress + mangle)

**Configuração atual (vite.config.ts):**

```ts
build: {
  target: 'es2015',
  sourcemap: false,  // ⚠️ CRÍTICO: desabilitado
  minify: 'terser',
  terserOptions: {
    compress: { pure_funcs: ['console.log', ...], drop_debugger: true },
    mangle: { safari10: true }
  }
}
```

**Efeitos:**
- `sourcemap: false` → Impossível mapear stack minificado para código fonte
- `mangle` → Todas as funções recebem nomes curtos
- `pure_funcs` → `console.log` etc. são removidos (mas `console.error` preservado)

## 1.4 Como mapear usando source maps

**Passos para debug forense:**

1. **Habilitar source maps em staging:**
```ts
// vite.config.ts
build: {
  sourcemap: true,  // ou 'hidden' para não expor ao usuário
  // ...
}
```

2. **Build com source maps:**
```bash
npm run build
# Gera App-xxx.js.map, vendor-router-xxx.js.map
```

3. **Ferramentas:**
- **source-map** (npm): `SourceMapConsumer.originalPositionFor({ line, column })`
- **Sentry**: Upload dos .map para desminificar erros em produção
- **Chrome DevTools**: Carrega .map automaticamente se estiverem no servidor

4. **Mapeamento manual:**
- Linha 43, coluna 141114 → Procurar no .map a entrada correspondente
- O formato Source Map v3 mapeia (line, column) gerado → (source, line, column, name) original

## 1.5 Como ativar source maps no build

**Opção A — Apenas staging (recomendado):**
```ts
build: {
  sourcemap: process.env.NODE_ENV !== 'production' || process.env.GENERATE_SOURCEMAP === 'true',
}
```

**Opção B — Hidden (para Sentry, não exposto ao cliente):**
```ts
build: {
  sourcemap: 'hidden',
}
```

**Opção C — Sempre (aumenta tamanho do deploy):**
```ts
build: {
  sourcemap: true,
}
```

**Segurança:** Não exponha source maps em produção pública; use apenas para upload em ferramentas de monitoramento (Sentry, LogRocket).

---

# FASE 2 — DIAGNÓSTICO ESTRUTURAL

## 2.1 Cenários React que causam crash

| Cenário | Risco no projeto | Evidência |
|---------|------------------|-----------|
| **Render com undefined** | ALTO | `movies`, `series` podem ser `[]` mas `moviesByGenre` pode não ser `Map` em transições; Home tem guard `instanceof Map` |
| **Props inválidas** | MÉDIO | `Media` com `null` em arrays — `deduplicateMedia`, `getMediaPoster` foram blindados |
| **Acesso a propriedade inexistente** | ALTO | `profile?.id`, `media.tmdb_id` — alguns acessos sem optional chaining |
| **Estado inicial null** | MÉDIO | `selectedMedia` null ao navegar para Details — há guard `if (!selectedMedia) return <LazyFallback />` |
| **useEffect infinito** | BAIXO | `loadData` depende de `activeProfile?.id`; sem dependências circulares óbvias |
| **setState em componente desmontado** | ALTO | `loadData` faz `setMovies`, `setSeries` etc.; sem `isMounted` ou AbortController |
| **useMemo mal configurado** | BAIXO | `organizeByGenre`, `validItems` — dependências corretas |
| **Hook fora de ordem** | BAIXO | Hooks no topo; HeroBanner teve correção para hooks antes de return condicional |
| **Violação de regras de hooks** | ALTO | **AdminDashboard em TV Box:** `() => <Navigate to="/" replace />` — componente que retorna Navigate pode ser chamado em contexto onde hooks do Router não estão prontos |

**Causa raiz mais provável (stack trace):** O erro ocorre na interseção **App + vendor-router**. O cenário **AdminDashboard retornando `<Navigate>`** quando `currentPage === Page.ADMIN` em TV Box pode causar renderização de `Navigate` em momento inadequado. Além disso, **dois sistemas de navegação** (estado `currentPage` vs React Router) podem colidir.

## 2.2 Cenários React Router

| Cenário | Risco | Evidência |
|---------|-------|-----------|
| **Param inexistente** | BAIXO | App usa estado, não `useParams` para fluxo principal |
| **useParams undefined** | BAIXO | Admin usa `useParams` em subrotas; LegacyApp não |
| **Navegação antes da rota existir** | MÉDIO | `Navigate` em Route pode executar antes do Router estar pronto |
| **Rota protegida sem validação** | MÉDIO | AdminRoute redireciona para `/` se não autenticado |
| **Navigate dentro de render** | ALTO | `AdminDashboard = () => <Navigate to="/" replace />` — Navigate é renderizado condicionalmente |
| **Redirect infinito** | BAIXO | Não há loop óbvio |
| **Outlet mal configurado** | N/A | Não usa Outlet |
| **Suspense + Router conflitante** | MÉDIO | Lazy components dentro de Routes; Suspense pode não estar na árvore correta |

**Causa provável:** `Navigate` dentro de um componente que é referenciado em `Route` mas que em TV Box retorna apenas `<Navigate>`. O React Router pode estar em estado inconsistente quando o path é `/*` e o componente filho tenta navegar.

## 2.3 Cenários Async Data

| Cenário | Risco | Evidência |
|---------|-------|-----------|
| **Render antes do fetch terminar** | ALTO | `catalogLoading` controla skeleton; race condition em `handleProfileSelect` (setLoading removido do setTimeout) |
| **Supabase retornando null** | MÉDIO | `getCatalogWithFilters` — retorno tipado mas sem validação runtime |
| **Promise não tratada** | MÉDIO | `loadData` tem try/catch; refresh em background tem `.catch` |
| **Try/catch ausente** | ALTO | `JSON.parse(cached)` no loadData — sem try/catch explícito no bloco que lê cache |
| **API retornando estrutura diferente** | MÉDIO | `stripUnknownCols` filtra colunas; mas `movies`, `series` podem ter itens malformados |

## 2.4 Build Only Errors

| Cenário | Risco | Evidência |
|---------|-------|-----------|
| **Variável removida pelo tree-shaking** | BAIXO | `define` injeta constantes; não há exports não usados críticos |
| **Import circular** | MÉDIO | Estrutura complexa; possível em contexts/hooks |
| **Lazy loading quebrado** | ALTO | Chunks separados; falha de rede ao carregar chunk = tela presa no LazyFallback |
| **Dynamic import falhando** | ALTO | `import('./App')` no index — se falhar, tela branca |
| **Incompatibilidade Smart TV** | ALTO | WebView Android 5.x/7.x; polyfills para IntersectionObserver, AbortController, ResizeObserver |
| **Polyfill ausente** | MÉDIO | `Object.fromEntries` polyfill; `Symbol.iterator` pode falhar em engines antigas |
| **Código dependendo de window** | MÉDIO | `window.location`, `localStorage` — SSR não é usado, mas verificação `typeof window` em alguns lugares |
| **Múltiplas cópias do React** | ALTO | **Já ocorreu:** framer-motion em chunk separado causou "useRef null"; corrigido com dedupe e framer-motion no bundle principal |

---

# FASE 3 — AUDITORIA DE ARQUITETURA

## 3.1 Estrutura segura?

**Não.** Pontos críticos:

- **Duplicação:** `components/components/` e `components/pages/` duplicam componentes; risco de divergência e bugs.
- **God component:** `LegacyAppInner` com 20+ useState; responsabilidade única violada.
- **Navegação híbrida:** Estado (`currentPage`) + React Router (`/admin/*`) sem sincronização; fonte de inconsistência.

## 3.2 Validação de dados?

**Parcial.** Existe:

- `isValidMedia` em mediaUtils
- `sanitizeMediaList` com pipeline validate → filter → deduplicate
- Guards em `deduplicateMedia`, `getMediaPoster`, `removeDuplicates`
- Filtros `filter(Boolean)` em cache e dados do Supabase

**Falta:**

- Validação de schema (Zod, Yup) para respostas de API
- Validação do cache localStorage antes de usar
- Validação de `UserProfile` em todos os pontos de uso

## 3.3 ErrorBoundary global?

**Sim.** Em `index.tsx`:

```tsx
<ErrorBoundary onError={...}>
  <App />
</ErrorBoundary>
```

E em cada seção do `renderPage()`. **Problema:** ErrorBoundary não tem `resetKeys`; após erro, usuário precisa recarregar ou clicar "Voltar".

## 3.4 Fallback UI?

**Sim.** `SectionErrorFallback` com mensagem de erro, stack e botão "Voltar para Início". `LazyFallback` para Suspense. **Problema:** Lazy loading sem retry — falha de rede deixa usuário preso.

## 3.5 App pode quebrar por falha de API?

**Sim.** Se `getCatalogWithFilters` falhar e o catch não cobrir todos os caminhos, ou se `applyCatalog` receber dados malformados, o render pode quebrar. O `loadData` tem try/catch e `setLoading(false)` no finally, mas o cache corrompido pode causar `JSON.parse` throw antes do try.

## 3.6 Sistema de logging?

**Sim.** `logger` em utils; `console.error` preservado no build. `errorStore` persiste último erro para diagnóstico. **Problema:** Sem integração com serviço externo (Sentry, LogRocket) para produção.

## 3.7 Fallback para offline?

**Não.** Não há detecção de offline, cache de fallback ou mensagem "Sem conexão". Supabase falha silenciosamente ou exibe erro genérico.

## 3.8 Proteção para renderização async?

**Parcial.** `catalogLoading` mostra skeleton. Mas `movies`, `series` podem ser `[]` e componentes como `CatalogRows` recebem `moviesByGenre` que pode não ser Map em transição. Guards existem em Home.

## 3.9 Separação camada de dados e UI?

**Parcial.** Serviços em `services/`, mas `LegacyAppInner` orquestra fetch, cache e estado. Falta um `CatalogContext` ou hook `useCatalog` que encapsule a lógica.

---

# FASE 4 — PLANO DE CORREÇÃO ESTRUTURADO

## 4.1 Checklist de Debug

- [ ] Habilitar source maps em build de staging
- [ ] Reproduzir erro em dev com React DevTools
- [ ] Verificar se erro ocorre apenas em TV Box build (`npm run build:tvbox`)
- [ ] Adicionar `console.error` com identificador único antes de cada `throw` suspeito
- [ ] Testar com `Router` removido temporariamente (usar apenas estado)
- [ ] Testar com `AdminDashboard` em TV Box retornando `null` em vez de `<Navigate>`
- [ ] Verificar `isTvBox` em runtime vs build time (pode divergir)
- [ ] Inspecionar `window.onerror` e `errorStore` no WebView via remote debugging

## 4.2 Plano de Correção Prioritário

| Prioridade | Ação | Impacto |
|------------|------|---------|
| P0 | Remover `AdminDashboard` que retorna `<Navigate>` em TV Box; usar `null` ou redirect via `setCurrentPage` | Elimina suspeita #1 do stack |
| P0 | Envolver `JSON.parse(cached)` em try/catch; invalidar cache em erro | Evita crash por cache corrompido |
| P0 | Habilitar source maps em build de staging | Permite diagnóstico forense |
| P1 | Unificar navegação: migrar para React Router completo OU remover Router e usar apenas estado | Elimina colisão de sistemas |
| P1 | Adicionar `resetKeys={[currentPage]}` no ErrorBoundary para recuperação sem reload | Melhora UX pós-erro |
| P1 | Implementar retry para lazy chunks (react-lazy-with-retry ou similar) | Evita tela presa em loading |
| P2 | Extrair lógica de catálogo para `useCatalog` ou `CatalogProvider` | Reduz complexidade do LegacyAppInner |
| P2 | Adicionar AbortController em fetches e cancelar no unmount | Evita setState em componente desmontado |

## 4.3 Plano de Hardening de Código

1. **Validação com Zod:** Schemas para `Media`, `UserProfile`, resposta do Supabase
2. **ErrorBoundary por rota:** Um boundary por seção com `resetKeys` e fallback específico
3. **Guards em todos os acessos a dados externos:** `if (!data) return fallback`
4. **Tipagem defensiva:** Evitar `as any`; usar type guards
5. **Testes E2E:** Playwright/Cypress para fluxo Login → Profiles → Home em modo headless

## 4.4 Plano de Prevenção Futura

1. **CI:** Build de staging com source maps; upload para Sentry
2. **Code review:** Checklist para novos componentes (guards, error states)
3. **Monitoring:** Sentry ou similar em produção
4. **Documentação:** Decisões arquiteturais (ADR) para navegação híbrida

## 4.5 Estratégia de Monitoramento

1. **Sentry:** Integrar; upload de source maps; alertas para erros novos
2. **Custom events:** Log de navegação (page, profile) para correlacionar com erros
3. **Health check:** Endpoint ou flag que verifica conectividade Supabase
4. **User feedback:** Botão "Reportar problema" que envia último erro do errorStore

---

# FASE 5 — MELHORIAS PROFISSIONAIS

## 5.1 ErrorBoundary global robusto

```tsx
// ErrorBoundary com resetKeys e retry
<ErrorBoundary
  fallback={(error) => <GlobalErrorFallback error={error} onRetry={() => reset()} />}
  onError={(err, info) => { reportToSentry(err, info); setLastError(err, 'boundary', info.componentStack); }}
  resetKeys={[currentPage, activeProfile?.id]}
>
  <App />
</ErrorBoundary>
```

**Implementar:** `reset()` que chama `setState` para limpar `hasError` (requer API pública no ErrorBoundary).

## 5.2 Sistema de captura de erro centralizado

Já existe `errorStore`. Melhorar:

- Adicionar `reportError(err, context)` que envia para backend/Sentry
- Manter últimos N erros (não só o último)
- Incluir contexto: `currentPage`, `activeProfile?.id`, `user?.id`

## 5.3 Sistema de logs para produção

- Níveis: `debug`, `info`, `warn`, `error`
- Em produção: apenas `warn` e `error`; buffer em memória com flush periódico
- Integração com serviço externo (opcional)

## 5.4 Fallback seguro de render

```tsx
// Padrão para componentes que dependem de dados async
function DataDrivenComponent({ data }: { data: Data | null }) {
  if (!data) return <Skeleton />;
  if (data.error) return <ErrorState onRetry={...} />;
  return <ActualContent data={data} />;
}
```

## 5.5 Strategy pattern para dados async

```ts
type CatalogStrategy = 
  | { status: 'loading' }
  | { status: 'success'; movies: Media[]; series: Media[] }
  | { status: 'error'; error: Error; retry: () => void };
```

## 5.6 Tipagem defensiva

- Evitar `as any`; usar `unknown` e type guards
- Interfaces com `?` para campos opcionais; validar em runtime onde necessário

## 5.7 Validação com Zod

```ts
const MediaSchema = z.object({
  id: z.string(),
  title: z.string(),
  type: z.enum(['movie', 'series']),
  tmdb_id: z.number().optional(),
  // ...
});
type Media = z.infer<typeof MediaSchema>;
const validated = MediaSchema.array().safeParse(data);
```

## 5.8 Boundary para rotas

```tsx
<Route path="/*" element={
  <ErrorBoundary fallback={<RouteErrorFallback />}>
    <LegacyApp />
  </ErrorBoundary>
} />
```

## 5.9 Suspense + fallback correto

- Fallback por rota, não genérico
- `React.Suspense` com `fallback` que indica qual chunk está carregando

## 5.10 Configuração ideal do Vite para TV

- `target: 'es2015'` ✓
- `sourcemap: true` em staging
- `optimizeDeps.include` para react, react-dom, framer-motion ✓
- `resolve.dedupe` para react, react-dom ✓
- Evitar chunks que isolam framer-motion ✓

## 5.11 Configuração ideal para Capacitor

- `androidScheme: 'https'` em produção (evitar cleartext)
- `allowMixedContent: false` em produção
- `server.url` para dev server em desenvolvimento
- Plugins explícitos se usar Camera, etc.

---

# FASE 6 — SEGURANÇA E ESTABILIDADE

## 6.1 Como evitar crash total

1. **ErrorBoundary em cada nível:** App → Router → LegacyApp → cada página
2. **Não deixar erros escaparem:** `window.onerror` e `onunhandledrejection` já capturam; garantir que `errorStore` persista
3. **Fallback em cascata:** Se Home quebrar, mostrar SectionErrorFallback; se App quebrar, mostrar tela de erro global

## 6.2 Como degradar graciosamente

1. **Modo offline:** Detectar `navigator.onLine`; exibir cache ou mensagem "Sem conexão"
2. **API falhou:** Usar cache local; exibir banner "Dados podem estar desatualizados"
3. **Chunk falhou:** Retry automático; se persistir, "Recarregar aplicativo"

## 6.3 Como impedir que erro em componente derrube app inteiro

- **ErrorBoundary por seção:** Cada página dentro de um boundary
- **Isolamento:** Componentes críticos (Player, LiveTV) em boundaries próprios
- **Keys:** Usar `key={currentPage}` para forçar remount e limpar estado corrompido

## 6.4 Como evitar tela branca

- **ErrorBoundary no root:** Sempre ter fallback no nível mais alto
- **Dynamic import com fallback:** `import('./App').catch(() => ({ default: ConfigErrorScreen }))`
- **Loading state:** Nunca renderizar null sem fallback visual

## 6.5 Como proteger navegação por controle remoto

- **Focus trap em modais:** Já existe `pushFocusTrap`/`popFocusTrap`
- **Prevenir foco em elementos quebrados:** `data-nav-item` apenas em elementos renderizados
- **Fallback para D-Pad:** Se spatial nav falhar, garantir que Tab/Enter ainda funcionem

---

# RESUMO EXECUTIVO

## Causa raiz mais provável do erro atual

O stack trace aponta para **App + vendor-router**. A combinação de:

1. **AdminDashboard em TV Box** retornando `<Navigate to="/" replace />` quando `currentPage === Page.ADMIN`
2. **Navegação híbrida** (estado + Router) sem sincronização
3. **Possível render de Navigate** em contexto onde o Router está em transição

gera um erro que o React Router propaga como "Error" genérico.

## Ação imediata recomendada

1. **Remover ou alterar** a linha:
   ```tsx
   const AdminDashboard = !isTvBox ? React.lazy(...) : () => <Navigate to="/" replace />;
   ```
   Para:
   ```tsx
   const AdminDashboard = !isTvBox ? React.lazy(...) : () => null;
   ```
   Ou garantir que `Page.ADMIN` nunca seja alcançado em TV Box (não exibir no menu).

2. **Habilitar source maps** em build de staging para o próximo ocorrência.

3. **Adicionar try/catch** em torno de `JSON.parse(cached)` no loadData.

---

*Documento gerado por auditoria técnica forense. Revisar e atualizar conforme correções implementadas.*
