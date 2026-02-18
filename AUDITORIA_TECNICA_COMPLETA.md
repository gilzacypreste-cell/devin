  # AUDITORIA TÉCNICA COMPLETA — RedX Spatial Streaming
  **Data:** 2026-02-17  
  **Versão do Projeto:** 0.0.0  
  **Auditor:** Antigravity AI  
  **Escopo:** Análise estática completa — sem modificação de código

  ---

  ## SUMÁRIO EXECUTIVO

  O projeto **RedX Spatial Streaming** é uma aplicação React/TypeScript de streaming de vídeo com foco em **TV Box / Android TV**, distribuída via WebView (Capacitor). A arquitetura é sólida em vários aspectos, mas apresenta **riscos críticos de segurança, inconsistências arquiteturais e débitos técnicos** que precisam ser endereçados antes de qualquer deploy em produção.

  **Nota geral: 6.2 / 10**

  | Dimensão | Nota |
  |---|---|
  | Arquitetura | 7/10 |
  | Segurança | 5/10 |
  | Performance | 7/10 |
  | Manutenibilidade | 5/10 |
  | Compatibilidade TV/Android | 8/10 |
  | Qualidade de Código | 6/10 |

  ---

  ## 1. VISÃO GERAL DA ARQUITETURA

  ### 1.1 Stack Tecnológico

  | Camada | Tecnologia | Versão |
  |---|---|---|
  | Framework UI | React | 18.3.1 |
  | Linguagem | TypeScript | ~5.8.2 |
  | Build Tool | Vite | ^6.2.0 |
  | Roteamento | react-router-dom | ^6.28.0 |
  | Backend/DB | Supabase | ^2.95.3 |
  | Animações | framer-motion | ^12.34.0 |
  | Ícones | lucide-react | ^0.563.0 |
  | Charts (Admin) | recharts | ^3.7.0 |
  | Mobile/TV | Capacitor | ^8.1.0 |
  | CSS | Tailwind CSS | ^4.1.18 |
  | Minificação | Terser | ^5.46.0 |

  ### 1.2 Estrutura de Diretórios

  ```
  redx-clean/
  ├── pages/              # 16 páginas (Home, Movies, Series, LiveTV, Player, Admin, etc.)
  │   └── admin/          # 12 sub-páginas administrativas
  ├── services/           # 19 serviços (supabase, stream, cache, hls, epg, p2p, etc.)
  ├── components/         # Componentes reutilizáveis
  ├── hooks/              # useSpatialNavigation.tsx (837 linhas)
  ├── contexts/           # AuthContext, ConfigContext
  ├── utils/              # soundEffects, dpadDebounce, tvScroll
  ├── layouts/            # Layouts de página
  ├── public/             # Assets estáticos
  └── android/            # Projeto Android (Capacitor)
  ```

  ### 1.3 Modelo de Dados Principal

  O sistema opera com as seguintes entidades centrais:

  - **Media** (`types.ts`): Filmes e séries com campos `id`, `tmdb_id`, `title`, `type`, `stream_url`, `platform`, `status`, etc.
  - **Channel** (`types.ts`): Canais de TV ao vivo com `stream_url`, `logo`, `category`, `name`.
  - **UserProfile**: Perfis múltiplos por conta, com suporte a controle parental.
  - **AppConfig**: Configurações globais do app (planos, pagamento, etc.).

  ### 1.4 Fluxo de Autenticação

  ```
  App.tsx → AuthProvider (Supabase) → localStorage ('redx-auth')
      ↓
  Profiles.tsx → seleção de perfil → estado local em App.tsx
      ↓
  Rotas protegidas → AdminRoute (verifica isAdmin)
  ```

  **Problema identificado:** A autenticação de admin é verificada via campo `is_admin` na tabela `users` do Supabase, mas não há verificação server-side nas queries — apenas client-side no componente `AdminRoute`.

  ---

  ## 2. ANÁLISE POR PÁGINA

  ### 2.1 `Login.tsx` (7.7 KB)
  - **Função:** Autenticação via Supabase (email/senha).
  - **Pontos positivos:** Integração com `AuthContext`, tratamento de erros.
  - **Riscos:** Sem rate limiting client-side para tentativas de login. Sem CAPTCHA.

  ### 2.2 `Home.tsx` (12.2 KB)
  - **Função:** Página principal com HeroBanner, MediaRows por categoria, filtro de plataforma.
  - **Pontos positivos:** `useRowWindowing` customizado para virtualização de linhas — excelente para TV Box com memória limitada.
  - **Riscos:**
    - O hook `useRowWindowing` usa `ROW_HEIGHT` e `VISIBLE_BUFFER` como constantes hardcoded — não se adapta a diferentes tamanhos de tela.
    - Filtro de plataforma refiltra o array completo a cada render.

  ### 2.3 `Movies.tsx` / `Series.tsx` (12.2 KB / 9.6 KB)
  - **Função:** Listagem paginada de filmes e séries com filtros de gênero e plataforma.
  - **Pontos positivos:** Paginação implementada via `getMoviesPaginated`.
  - **Riscos:** Duplicação de lógica entre `Movies.tsx` e `Series.tsx` — candidatos a refatoração em componente compartilhado.

  ### 2.4 `LiveTV.tsx` (48.8 KB) ⚠️ ARQUIVO CRÍTICO
  - **Função:** TV ao vivo com lista de canais, EPG, zapping, OSD.
  - **Pontos positivos:**
    - Sistema de zapping profissional (Up/Down sem abrir menu).
    - OSD de canal com informações EPG.
    - Histórico de canais via `localStorage`.
    - Auto-hide do menu após 2s.
    - Desabilita o `SpatialNavProvider` global para usar navegação própria.
  - **Riscos:**
    - **48.8 KB é excessivo para um único componente.** Deveria ser dividido em: `ChannelList`, `EPGPanel`, `ZappingOSD`, `LiveTVKeyboard`.
    - `useFocusable` é um mock local (`const useFocusable = () => ...`) — indica código legado não removido.
    - O `useEffect` de teclado tem 12 dependências — alto risco de re-registro desnecessário de listeners.
    - YouTube embed usa `split('v=')[1]` para extrair ID — quebra com URLs `youtu.be/`.

  ### 2.5 `Player.tsx` (tamanho não verificado)
  - **Contexto histórico:** Conversas anteriores indicam que o Player passou por refatoração recente (remoção de hls.js, erros de sintaxe corrigidos).
  - **Risco:** Estado de estabilidade incerto após múltiplas edições.

  ### 2.6 `Details.tsx` (tamanho não verificado)
  - **Contexto histórico:** Página expandida para usar TMDB API com cast, crew, temporadas, episódios.
  - **Risco:** Dependência pesada do TMDB API — sem fallback robusto se a API estiver indisponível.

  ### 2.7 `Settings.tsx` (82.3 KB) ⚠️ MAIOR ARQUIVO DO PROJETO
  - **Risco crítico:** 82 KB em um único arquivo é um sinal de alerta severo. Impossível de manter, testar ou revisar com segurança.

  ### 2.8 `Search.tsx` (21.6 KB)
  - **Função:** Busca full-text no catálogo.
  - **Risco:** Busca provavelmente client-side sobre o catálogo completo — sem debounce verificado.

  ### 2.9 `Kids.tsx` (20.5 KB)
  - **Função:** Modo infantil com controle parental.
  - **Risco:** Controle parental implementado client-side — pode ser contornado por usuários técnicos.

  ### 2.10 `Profiles.tsx` (24.9 KB)
  - **Função:** Seleção e gerenciamento de perfis.
  - **Pontos positivos:** Suporte a múltiplos perfis por conta.

  ### 2.11 `Admin.tsx` + `/admin/*` (21.7 KB + 12 sub-páginas)
  - **Função:** Dashboard administrativo com métricas, gestão de conteúdo, usuários, planos.
  - **Risco:** Proteção apenas client-side via `AdminRoute`. Queries ao Supabase não verificam permissão server-side (RLS).

  ---

  ## 3. ANÁLISE DOS SERVIÇOS

  ### 3.1 `supabaseService.ts` (26.6 KB) — SERVIÇO CENTRAL

  **Pontos positivos:**
  - Singleton HMR-safe via `globalThis.__supabase_client__`.
  - `persistSession: true` + `autoRefreshToken: true` — essencial para TV Box.
  - `detectSessionInUrl: false` — correto para Capacitor/APK.
  - `fetchAllRows<T>` com paginação automática (1000 por página).
  - Suporte a planos locais para TV Box offline.

  **Riscos identificados:**
  ```
  RISCO CRÍTICO: Sem Row Level Security (RLS) verificado nas tabelas.
  Se RLS não estiver ativo no Supabase, qualquer usuário autenticado
  pode ler/escrever dados de outros usuários via anon key.
  ```

  - A `anon key` está exposta no frontend (inevitável com Supabase), mas sem RLS isso é perigoso.
  - `SERVICE_ROLE` key não está exposta (correto).
  - Sem validação de tipos nos dados retornados do Supabase — cast direto `as T[]`.

  ### 3.2 `streamService.ts` (22.1 KB)

  **Pontos positivos:**
  - Cache LRU em memória para URLs de stream.
  - Fallback: localStorage → Supabase → busca por título → busca por TMDB ID.
  - Priorização de imagens WebP locais.
  - Salvamento resiliente de progresso (Supabase + localStorage fallback).

  **Riscos:**
  - Cache em memória é perdido ao recarregar a página (TV Box reinicia o WebView).
  - Sem expiração de TTL no cache em memória — URLs de stream podem ficar stale indefinidamente.

  ### 3.3 `cacheService.ts` (22.9 KB) — ARQUITETURA SOFISTICADA

  **Pontos positivos:**
  - Cache em 2 camadas: L1 (MemoryCache, 200 entradas) + L2 (IndexedDB, 2000 entradas).
  - Stale-While-Revalidate implementado.
  - TTLs configuráveis por tipo de dado.
  - Eviction por LRU e por expiração.
  - Hook `useCachedData` para integração React.
  - Limite de 2MB por entrada.

  **Riscos:**
  - `CacheDB.evictExpired()` faz `getAll()` antes de deletar — O(n) em memória. Com 2000 entradas pode ser lento em TV Box.
  - `MemoryCache` usa `Map.keys().next().value` para LRU — não é verdadeiro LRU (remove o mais antigo inserido, não o menos acessado).

  ### 3.4 `hlsStreamingService.ts` (23.9 KB)

  **Pontos positivos:**
  - Config otimizada para TV Box: buffer 30s, ABR adaptativo, retry com backoff linear.
  - `capLevelToPlayerSize: true` — ajusta qualidade ao tamanho real do player.
  - Detecção de velocidade de rede com média móvel (5 amostras).
  - Singleton global reutilizável.
  - Recuperação de erros: network → `startLoad()`, media → `recoverMediaError()`, outros → recria instância.

  **Riscos:**
  - `hls.js` está listado como dependência mas **não aparece no `package.json`** analisado. Isso indica que pode estar sendo importado de forma incorreta ou foi removido sem atualizar o serviço.
  - `import Hls from 'hls.js'` na linha 1 — se `hls.js` não estiver instalado, este arquivo causará erro de build.

  ### 3.5 `epgService.ts` (14.8 KB)

  **Função:** Guia de programação eletrônica (EPG) para canais ao vivo.
  - Carregado em background após canais.
  - Atualizado a cada 60 segundos.

  ### 3.6 `p2pService.ts` (16.1 KB) ⚠️ RISCO LEGAL/TÉCNICO

  **Risco:** Serviço P2P implementado. Dependendo da implementação, pode violar termos de serviço de ISPs ou criar responsabilidade legal pelo compartilhamento de conteúdo.

  ### 3.7 `bufferPreloadService.ts` (21.8 KB)

  **Função:** Pré-carregamento de buffer para reduzir tempo de início de reprodução.
  - Risco: Consumo de banda em background sem controle do usuário.

  ### 3.8 `tmdbCatalog.ts` (12.3 KB) / `tmdb.ts` (11.0 KB)

  **Contexto histórico:** Filtro "Real Content Only" causou catálogo vazio em conversas anteriores.
  - **Risco:** Lógica de filtragem agressiva pode ocultar conteúdo válido.

  ### 3.9 `adminService.ts` (16.0 KB)

  **Risco:** Operações administrativas (CRUD de conteúdo, usuários, planos) executadas com a `anon key`. Sem RLS, qualquer usuário pode executar essas operações.

  ---

  ## 4. ANÁLISE DO SISTEMA DE NAVEGAÇÃO TV

  ### 4.1 `useSpatialNavigation.tsx` (837 linhas)

  **Arquitetura:** Sistema de navegação espacial por proximidade geométrica — algoritmo nearest-neighbor com projeção vetorial e distância ponderada.

  **Pontos positivos:**
  - Algoritmo sofisticado: `findNearestInDirection` com `PRIMARY_WEIGHT=1.0` e `LATERAL_WEIGHT=2.5`.
  - Focus trap para modais (stack de traps).
  - Focus groups com navegação Tab.
  - Skip links para seções.
  - Wrap circular configurável por eixo (H/V independentes).
  - Memória de coluna por row.
  - Sound effects integrados.
  - Ripple effect visual.
  - Retry de foco com 3 tentativas (200ms, 600ms, 1200ms) para lazy rendering.
  - `data-nav-wrap-h`, `data-nav-wrap-v`, `data-nav-wrap` por elemento.

  **Riscos:**
  - `getAllFocusables()` faz `getBoundingClientRect()` em todos os elementos — pode ser lento com muitos itens.
  - `getFocusablesNearRow()` limita a ±2 rows — pode falhar em layouts não-lineares.
  - O `focusIndicator` está **desabilitado** (`updateFocusIndicator` é no-op) — comentário diz "causava retângulo vermelho visível". Isso significa que o feedback visual de foco depende 100% do CSS `:focus-visible`.

  ### 4.2 Integração TV em `LiveTV.tsx`

  - Desabilita `SpatialNavProvider` global e implementa navegação própria.
  - Throttle de 300ms para Up/Down, 80ms para outros.
  - Zapping com Up/Down em modo fullscreen.
  - Comportamento profissional: Enter abre menu, Escape fecha/sai.

  ### 4.3 `capacitor.config.ts`

  ```typescript
  // Indica build para Android/iOS via Capacitor
  ```
  - Configuração presente para build APK.
  - `android/` diretório presente.

  ---

  ## 5. ANÁLISE DE PERFORMANCE

  ### 5.1 Build e Bundle

  **Configuração Vite (vite.config.ts):**
  - Target: `es2020` — compatível com Android TV moderno.
  - Minificação: Terser com 2 passes.
  - `drop_console: false` mas `pure_funcs` lista 18 tipos de console — apenas `console.error` sobrevive.
  - Manual chunks bem definidos:

  | Chunk | Conteúdo | Estratégia |
  |---|---|---|
  | `vendor-react` | react, react-dom | Core — sempre carregado |
  | `vendor-router` | react-router-dom | Boot |
  | `vendor-supabase` | @supabase/supabase-js | Dados |
  | `vendor-ui` | framer-motion, lucide-react | UI |
  | `vendor-charts` | recharts | Admin only |

  **Pontos positivos:**
  - `recharts` isolado em chunk separado — TV Box nunca carrega.
  - `chunkSizeWarningLimit: 500` KB.
  - `assetsInlineLimit: 4096` bytes.

  ### 5.2 Lazy Loading

  ```typescript
  // Login e Navigation: carregamento imediato (primeira tela)
  // Profiles: carregamento imediato (evita tela preta)
  // Todas as outras páginas: React.lazy()
  // Admin: lazy loaded (só carrega ao acessar /admin)
  ```

  **Avaliação:** Estratégia correta. Login e Profiles imediatos evitam flash de tela preta.

  ### 5.3 Virtualização

  - `useRowWindowing` em `Home.tsx`: renderiza apenas rows visíveis ± buffer.
  - `VirtualGrid.tsx` (13.9 KB): grid virtual para listas longas.
  - `LazyImage.tsx` (9.1 KB): carregamento lazy de imagens com IntersectionObserver.

  ### 5.4 Arquivo Problemático

  ```
  temp_series.m3u — 77.6 MB no diretório raiz do projeto
  ```
  **CRÍTICO:** Arquivo de 77MB no repositório. Isso:
  1. Aumenta drasticamente o tempo de `git clone`.
  2. Pode ser incluído acidentalmente no build.
  3. Deve ser adicionado ao `.gitignore` imediatamente.

  ---

  ## 6. AUDITORIA DE SEGURANÇA

  ### 6.1 Exposição de Credenciais

  | Item | Status | Risco |
  |---|---|---|
  | `VITE_SUPABASE_URL` | Exposto no bundle | Baixo (público por design) |
  | `VITE_SUPABASE_ANON_KEY` | Exposto no bundle | **Médio** — requer RLS |
  | `SERVICE_ROLE` key | Não exposto | ✅ Correto |
  | `.env` no repositório | Presente (989 bytes) | **CRÍTICO** se commitado |

  ### 6.2 Row Level Security (RLS)

  **Status: NÃO VERIFICADO — RISCO CRÍTICO**

  Sem RLS ativo no Supabase:
  - Qualquer usuário autenticado pode ler dados de outros usuários.
  - Qualquer usuário pode executar operações de admin via API direta.
  - A proteção `AdminRoute` é apenas cosmética (client-side).

  **Verificação necessária:** Acessar Supabase Dashboard → Authentication → Policies e confirmar RLS em todas as tabelas.

  ### 6.3 Proteção de Rotas Admin

  ```typescript
  // AdminRoute.tsx verifica isAdmin do AuthContext
  // isAdmin vem do campo is_admin na tabela users
  // Problema: verificação apenas client-side
  ```

  Um usuário malicioso pode:
  1. Autenticar normalmente.
  2. Editar `is_admin` diretamente via Supabase API (se RLS não estiver ativo).
  3. Acessar todas as funcionalidades admin.

  ### 6.4 Controle Parental

  - Implementado client-side em `App.tsx`.
  - PIN de controle parental armazenado localmente.
  - **Risco:** Pode ser contornado limpando localStorage.

  ### 6.5 `.env` no Repositório

  O arquivo `.env` (989 bytes) está presente no diretório raiz. Se estiver sendo commitado no Git (verificar `.gitignore`), as credenciais do Supabase estão expostas no histórico do repositório.

  ---

  ## 7. COMPATIBILIDADE TV/ANDROID

  ### 7.1 Pontos Fortes

  | Feature | Implementação | Avaliação |
  |---|---|---|
  | Navegação D-Pad | `useSpatialNavigation` (837 linhas) | ✅ Excelente |
  | Zapping | Up/Down em fullscreen | ✅ Profissional |
  | Persistência de sessão | `localStorage` + `persistSession: true` | ✅ Correto |
  | HLS adaptativo | `hlsStreamingService` com config TV Box | ✅ Bem configurado |
  | Buffer otimizado | 30s buffer, 60MB max | ✅ Adequado |
  | Sound effects | D-Pad, select, back, error | ✅ UX TV |
  | Focus memory | Memória de coluna por row | ✅ Correto |
  | Retry de foco | 3 tentativas (200/600/1200ms) | ✅ Robusto |
  | APK build | Capacitor 8.1.0 | ✅ Presente |

  ### 7.2 Riscos para TV Box

  | Risco | Severidade | Descrição |
  |---|---|---|
  | `Settings.tsx` 82KB | Alta | Arquivo enorme pode causar lag ao carregar |
  | `LiveTV.tsx` 48KB | Média | Componente monolítico, difícil de otimizar |
  | `temp_series.m3u` 77MB | Alta | Pode ser incluído no APK acidentalmente |
  | Cache em memória | Média | Perdido ao reiniciar WebView |
  | `p2pService.ts` | Alta | P2P pode ser bloqueado por firewalls de TV Box |
  | YouTube embed | Média | `split('v=')[1]` quebra com URLs `youtu.be/` |

  ### 7.3 Análise do `capacitor.config.ts`

  Arquivo presente (296 bytes) — configuração mínima para build Android. Verificar:
  - `webDir` aponta para `dist/`?
  - `server.androidScheme` configurado?
  - Permissões de rede no `AndroidManifest.xml`?

  ---

  ## 8. PROBLEMAS CRÍTICOS IDENTIFICADOS

  ### 🔴 CRÍTICO 1: `temp_series.m3u` (77.6 MB) no repositório
  **Impacto:** Build lento, APK inflado, repositório corrompido.  
  **Ação:** Adicionar ao `.gitignore`, remover do histórico Git com `git filter-branch` ou BFG.

  ### 🔴 CRÍTICO 2: RLS não verificado no Supabase
  **Impacto:** Exposição total de dados de todos os usuários.  
  **Ação:** Verificar e ativar RLS em todas as tabelas com políticas adequadas.

  ### 🔴 CRÍTICO 3: `hls.js` ausente do `package.json`
  **Impacto:** `hlsStreamingService.ts` importa `hls.js` mas a dependência não está no `package.json`.  
  **Ação:** Verificar se `hls.js` está instalado. Se foi removido, o serviço precisa ser atualizado.

  ### 🔴 CRÍTICO 4: `.env` potencialmente commitado
  **Impacto:** Credenciais do Supabase expostas no histórico Git.  
  **Ação:** Verificar `.gitignore`, rotacionar chaves se necessário.

  ### 🟠 ALTO 1: `Settings.tsx` com 82.3 KB
  **Impacto:** Impossível de manter, testar ou revisar. Risco de regressões.  
  **Ação:** Dividir em sub-componentes por seção de configuração.

  ### 🟠 ALTO 2: `LiveTV.tsx` com 48.8 KB e `useFocusable` mock
  **Impacto:** Código legado não removido, componente monolítico.  
  **Ação:** Remover `useFocusable` mock, dividir em componentes menores.

  ### 🟠 ALTO 3: Proteção admin apenas client-side
  **Impacto:** Qualquer usuário pode acessar funcionalidades admin sem RLS.  
  **Ação:** Implementar RLS + verificação server-side via Supabase Functions.

  ### 🟡 MÉDIO 1: YouTube URL parsing frágil
  **Impacto:** Canais com URLs `youtu.be/` não reproduzem corretamente.  
  **Ação:** Usar regex robusta para extrair YouTube video ID.

  ### 🟡 MÉDIO 2: Cache em memória sem TTL no `streamService.ts`
  **Impacto:** URLs de stream stale podem ser retornadas indefinidamente.  
  **Ação:** Adicionar TTL ao cache LRU em memória.

  ### 🟡 MÉDIO 3: `Home_restaurado.js` no diretório `pages/`
  **Impacto:** Arquivo JavaScript (não TypeScript) de restauração no diretório de produção.  
  **Ação:** Remover arquivo de backup do diretório de produção.

  ### 🟡 MÉDIO 4: Duplicação de lógica entre `Movies.tsx` e `Series.tsx`
  **Impacto:** Manutenção duplicada, risco de divergência.  
  **Ação:** Extrair lógica comum para hook `useCatalogPage`.

  ---

  ## 9. DÉBITOS TÉCNICOS

  | Item | Arquivo | Tipo | Prioridade |
  |---|---|---|---|
  | `useFocusable` mock não removido | `LiveTV.tsx` L23-27 | Código morto | Alta |
  | `Home_restaurado.js` | `pages/` | Arquivo de backup | Alta |
  | `temp_series.m3u` 77MB | raiz | Arquivo de dados | Crítica |
  | `Nova pasta/` no raiz | raiz | Diretório temporário | Média |
  | `ChatGPT Image...png` 2.2MB | raiz | Asset não relacionado | Baixa |
  | `vinheta.mp4` 3.7MB | raiz | Asset não otimizado | Baixa |
  | Múltiplos `.md` de análise | raiz | Documentação redundante | Baixa |
  | `focusIndicator` desabilitado | `useSpatialNavigation.tsx` | Feature incompleta | Média |
  | `estimateLatency()` impreciso | `hlsStreamingService.ts` | Métrica incorreta | Baixa |

  ---

  ## 10. ANÁLISE DO SISTEMA DE CACHE

  ### Arquitetura de Cache (3 camadas)

  ```
  L1: MemoryCache (Map, 200 entradas, volátil)
      ↓ miss
  L2: IndexedDB via CacheDB (2000 entradas, persistente)
      ↓ miss ou stale
  L3: Supabase / API externa (fonte de verdade)
  ```

  **Stale-While-Revalidate:** Implementado em `getOrFetch()` — retorna dados stale imediatamente e revalida em background. Excelente para UX em TV Box com rede lenta.

  **TTLs configurados:**
  - Metadados de vídeo: 1 hora
  - Categorias: 24 horas
  - Dados do usuário: 5 minutos
  - Config: 12 horas
  - TMDB enriquecido: 6 horas
  - Stream URL: 30 minutos

  **Problema:** `streamService.ts` tem seu próprio cache LRU em memória **separado** do `cacheService.ts`. Dois sistemas de cache paralelos podem causar inconsistências.

  ---

  ## 11. ROADMAP ESTRATÉGICO

  ### Fase 1 — Segurança e Estabilidade (Urgente, 1-2 semanas)

  1. **Ativar RLS no Supabase** em todas as tabelas com políticas por `auth.uid()`.
  2. **Verificar `.gitignore`** — garantir que `.env` não está commitado.
  3. **Remover `temp_series.m3u`** do repositório e do histórico Git.
  4. **Verificar `hls.js`** — confirmar se está instalado ou remover `hlsStreamingService.ts`.
  5. **Remover `Home_restaurado.js`** do diretório `pages/`.

  ### Fase 2 — Refatoração Crítica (2-4 semanas)

  6. **Dividir `Settings.tsx`** (82KB) em componentes por seção.
  7. **Dividir `LiveTV.tsx`** (48KB) em `ChannelList`, `EPGPanel`, `ZappingOSD`.
  8. **Remover `useFocusable` mock** de `LiveTV.tsx`.
  9. **Unificar sistemas de cache** — `streamService.ts` deve usar `cacheService.ts`.
  10. **Corrigir YouTube URL parsing** com regex robusta.

  ### Fase 3 — Qualidade e Performance (4-8 semanas)

  11. **Extrair hook `useCatalogPage`** para eliminar duplicação entre `Movies.tsx` e `Series.tsx`.
  12. **Adicionar TTL ao cache LRU** em `streamService.ts`.
  13. **Implementar testes unitários** para `useSpatialNavigation`, `cacheService`, `streamService`.
  14. **Otimizar `CacheDB.evictExpired()`** — evitar `getAll()` em memória.
  15. **Revisar `p2pService.ts`** — avaliar implicações legais e técnicas.

  ### Fase 4 — Funcionalidades e Polimento (8+ semanas)

  16. **Reativar `focusIndicator`** com implementação correta (sem artefato visual).
  17. **Implementar rate limiting** no login (client-side).
  18. **Adicionar verificação server-side** para operações admin via Supabase Edge Functions.
  19. **Otimizar `bufferPreloadService.ts`** com controle de banda do usuário.
  20. **Auditoria de acessibilidade** para modo web (não-TV).

  ---

  ## 12. CONCLUSÃO

  O projeto RedX Spatial Streaming demonstra **ambição técnica significativa** — o sistema de navegação espacial (`useSpatialNavigation`), a arquitetura de cache em 2 camadas com SWR, e o HLS adaptativo otimizado para TV Box são implementações de qualidade profissional.

  Os **riscos críticos** estão concentrados em:
  1. **Segurança** (RLS, `.env`, proteção admin).
  2. **Manutenibilidade** (`Settings.tsx` 82KB, `LiveTV.tsx` 48KB).
  3. **Higiene do repositório** (`temp_series.m3u` 77MB, arquivos temporários).

  Com as correções da **Fase 1** aplicadas, o projeto estará em condição segura para produção. As fases seguintes elevarão a qualidade do código a um nível sustentável para crescimento a longo prazo.

  ---

  *Relatório gerado por análise estática. Nenhum código foi modificado durante esta auditoria.*
