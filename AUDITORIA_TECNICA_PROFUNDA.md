# AUDITORIA TÉCNICA PROFUNDA — REDX Spatial Streaming

**Data:** 21/02/2025  
**Objetivo:** Identificar por que os canais m3u8 demoram para carregar e propor correções técnicas reais.  
**Player:** HTML5 `<video>` nativo (sem hls.js, video.js ou wrappers externos).

---

## RESUMO EXECUTIVO

| Área | Status | Impacto |
|------|--------|---------|
| Boot do App | MÉDIO | Catálogo + canais + EPG competem por rede/CPU; loading até 15s |
| Página LiveTV | CRÍTICO | Sem virtualização — renderiza todos os canais; EPG XML no main thread |
| Player HTML5 | CRÍTICO | `preload="auto"` em live; falta `pause()` antes de trocar src; race conditions |
| Rede | MÉDIO | Canais do Supabase; m3u8 depende do servidor externo |
| Android TV Box | CRÍTICO | backdrop-filter/blur em dezenas de componentes — pesado em hardware fraco |

---

## 1 — BOOT DO APP

### Tempo até first render
- `index.tsx` monta App com `React.StrictMode` — sem lazy do App em si.
- `AuthProvider` bloqueia com `loading: true` até `getSession()` (timeout 3s).
- `LegacyAppInner` exibe loading de catálogo até `setLoading(false)` — máx 15s (`loadTimeout`).

### Tempo até interactive
- Login/Profiles carregam imediatamente.
- Home/Movies/Series etc. são lazy com `React.Suspense` — OK.
- **Problema:** `loadData()` no useEffect do catálogo roda em paralelo com `channelsService.loadChannels()` e `initEPG()` — todos competem por rede e CPU.

### Componentes que re-renderizam desnecessariamente
- `LegacyAppInner` tem ~20 `useState`; qualquer mudança re-renderiza toda a árvore.
- `renderPage()` é chamado a cada render — não memoizado.
- `navigate`, `handlePlayMedia`, `handleBackToPrevious` — parcialmente memoizados.

### useEffect disparando múltiplas vezes
- useEffect do catálogo: `[]` — OK.
- useEffect do foco (`pagesWithRows`): `[currentPage, focusToFirstRow, setPosition]` — `focusToFirstRow` pode mudar e disparar.
- useEffect do `nextEpisodeData`: `[currentPage, selectedMedia, user?.id]` — dispara em qualquer mudança.

### Falta de React.memo
- Home, Movies, Series, Details, Player — não memoizados.
- ChannelList, ChannelItem, LivePlayerArea — memoizados OK.

### Falta de useCallback
- `navigate` — função inline, recriada a cada render.
- `handlePlayMedia` — não memoizado.
- `handleProfileSelect`, `handleBackToHome` — não memoizados.
- Callbacks passados para Home/Movies etc. recriam referências.

### Falta de useMemo
- `organizeByGenre` — função pura chamada em `applyCatalog` — OK.
- `filteredChannels` em LiveTV — useMemo OK.

### Suspense
- Usado para lazy routes — OK.
- Fallback `LazyFallback` com spinner — adequado.

### Recomendações Boot
1. Memoizar `navigate`, `handlePlayMedia`, `handleProfileSelect` com `useCallback`.
2. Memoizar `renderPage()` ou extrair para componente com props estáveis.
3. Reduzir `loadTimeout` de 15s para 8s e exibir cache mais cedo.
4. Considerar `requestIdleCallback` para EPG (já usado em LiveTV) no boot do catálogo.

---

## 2 — PÁGINA DE CANAIS (LIVETV)

### Está renderizando todos os canais?
**SIM.** `ChannelList` faz `filteredChannels.map(...)` — todos os canais são renderizados no DOM.

### Existe virtualização?
**NÃO.** O projeto tem `VirtualGrid.tsx` para grids, mas ChannelList não usa. Com 100+ canais = 100+ nós no DOM + 100+ `ChannelItem` com `getCurrentProgramme(channel.name)` por item.

### Parsing M3U no thread principal?
**NÃO.** Canais vêm do Supabase (`getAllChannels`) — tabela `channels` com `stream_url` já pronta. Não há parsing de M3U na LiveTV.

### Parsing EPG XML no thread principal?
**SIM.** `epgService.parseXMLTV(text)` usa `DOMParser` e itera `doc.querySelectorAll('programme')` — bloqueia a main thread. O arquivo `epg-br.xml` tem ~18k programas.

### Está bloqueando UI?
- EPG inicia com `requestIdleCallback` (timeout 2s) — mitigado.
- **Problema:** `getCurrentProgramme` e `getProgrammeProgress` são chamados por canal a cada render de `ChannelItem` — com 100 canais = 100+ chamadas síncronas por frame.

### Está recalculando lista a cada render?
- `filteredChannels` — useMemo OK.
- `ChannelItem` chama `getCurrentProgramme(channel.name)` no render — sem cache por canal.

### Uso incorreto de keys?
- `key={channel.name + channel.stream_url}` — pode colidir. Preferir `channel.id ?? channel.name + channel.stream_url`.

### Recomendações LiveTV
1. **Virtualizar** a lista de canais — `react-window` ou windowing manual para renderizar só ~15–20 itens visíveis.
2. **Mover parsing EPG** para Web Worker — `parseXMLTV` em worker, resultado via `postMessage`.
3. **Cache** de `getCurrentProgramme` por canal — evitar recalcular a cada render; invalidar a cada minuto.
4. Key estável: `key={channel.id ?? channel.name + channel.stream_url}`.

---

## 3 — PLAYER HTML5 (FOCO CRÍTICO)

### Como o src é trocado?
`LiveTVVideo.tsx` (browser):
```ts
video.src = streamUrl;
video.load();
video.play().then(...)
```
- **Problema:** Não chama `video.pause()` antes de trocar src.
- **Problema:** Não aguarda `loadedmetadata` ou `canplay` — chama `play()` imediatamente após `load()`.

### O src antigo é removido?
Sim, no cleanup: `video.pause(); video.removeAttribute('src'); video.load();`
- **Problema:** Race condition — se o usuário trocar de canal rapidamente, o cleanup do efeito anterior pode rodar depois do novo efeito ter setado src.

### Está chamando video.pause() antes?
**Não** antes de setar o novo src. Apenas no cleanup.

### Está chamando removeAttribute("src")?
Sim, no cleanup.

### Está chamando load() corretamente?
Sim, após setar src.

### Está aguardando loadedmetadata ou canplay?
**Não.** O código chama `video.play()` logo após `video.load()` — `load()` é assíncrono. O `play()` pode falhar ou demorar se o buffer não estiver pronto.

### Está usando preload="auto"?
**SIM — ERRO para live.** `preload="auto"` em streams ao vivo faz o navegador tentar bufferar mais do que necessário e pode atrasar o first frame. Para HLS live, o ideal é `preload="metadata"` ou `preload="none"`.

### Autoplay que pode bloquear?
Usa `muted=true` inicialmente e depois `setMuted(false)` após play() — correto para contornar política de autoplay.

### Existem múltiplos &lt;video&gt; montados?
Não. Apenas um video por LivePlayerArea.

### O player é recriado a cada troca?
O `LiveTVVideo` recebe `streamUrl` como prop. O video tem `key={streamUrl}` — isso força **remount** do elemento a cada troca de canal. Pode ser desnecessário se o cleanup estiver correto.

### Existe cleanup no useEffect?
Sim.

### O ref é estável?
Sim, `useRef`.

### Recomendações Player HTML5
1. Chamar `video.pause()` **antes** de trocar src.
2. Aguardar `canplay` ou `loadeddata` antes de `play()`.
3. Usar `preload="metadata"` para live (.m3u8).
4. Evitar race condition: usar `AbortController` ou flag `cancelled` para ignorar resultado do `play()` se `streamUrl` mudou durante o carregamento.
5. Avaliar remover `key` do video se estiver causando remount desnecessário.

---

## 4 — REDE

- **Boot:** Supabase (auth, catálogo, canais), EPG (local ou remoto).
- **LiveTV:** `getAllChannels` (Supabase) — uma requisição.
- **Troca de canal:** navegador faz GET do m3u8 → depois GET dos segmentos .ts.
- `preconnect` para Supabase no index.html — OK.
- **m3u8:** depende do servidor do provedor — pode ser 500ms–2s em servidores lentos.

### Recomendações Rede
1. Adicionar `preconnect` para domínios de stream conhecidos (se houver padrão).
2. Considerar prefetch do m3u8 do canal selecionado quando o menu abre.
3. Exibir indicador "Conectando..." com timeout (ex.: 10s) e opção de retry.

---

## 5 — ANDROID TV BOX (HARDWARE FRACO)

### Uso de backdrop-filter
**Extensivo.** Encontrado em: index.html `.glass`, LiveTV.tsx EPG panel, ChannelItem (blur 20px por item), ChannelList, Details, Profiles, HeroBanner, Player, Login, etc.

### Uso de blur
- `filter: blur(20px)`, `blur(40px)`, `blur(60px)` em vários componentes.
- `backdrop-filter: blur(Xpx)` — muito custoso em GPU fraca.

### Recomendações Android TV
1. Desabilitar ou reduzir backdrop-filter na LiveTV — usar `bg-black/80` sólido em vez de `backdrop-blur-xl` no EPG e no menu.
2. ChannelItem: aplicar backdropFilter **apenas quando isFocused**; usar `rgba` sólido quando não focado.
3. Criar variável de ambiente ou media query para "low-end device" e aplicar CSS simplificado (sem blur, menos sombras).
4. Reduzir animações em TV Box — `prefers-reduced-motion` ou flag manual.

---

## PLANO DE CORREÇÕES PRIORITÁRIAS

### Prioridade 1 (Impacto imediato no carregamento m3u8)
1. **LiveTVVideo:** `pause()` antes de trocar src; aguardar `canplay` antes de `play()`; `preload="metadata"` para .m3u8.
2. **LiveTVVideo:** Tratar race condition com flag ou AbortController ao trocar canal rapidamente.

### Prioridade 2 (Performance LiveTV)
3. **ChannelList:** Virtualizar lista (react-window ou windowing manual).
4. **ChannelItem:** Cache de `getCurrentProgramme` por canal; reduzir chamadas por render.
5. **EPG:** Mover `parseXMLTV` para Web Worker.

### Prioridade 3 (Boot e re-renders)
6. **App:** useCallback para navigate, handlePlayMedia, handleProfileSelect.
7. **App:** Reduzir loadTimeout e exibir cache mais cedo.

### Prioridade 4 (Android TV)
8. **LiveTV:** Remover ou reduzir backdrop-filter no EPG e ChannelItem.
9. **Global:** Flag ou media query para "low-end" com CSS simplificado.

---

## CÓDIGO SUGERIDO — LiveTVVideo (correções críticas)

```tsx
// No useEffect do video (browser):
useEffect(() => {
  if (isNativePlatform()) return;
  const video = videoRef.current;
  if (!video || !streamUrl || isYouTube) return;

  let cancelled = false;
  setMuted(true);
  setLoading(true);

  // 1. Limpar src antigo ANTES de setar novo
  video.pause();
  video.removeAttribute('src');
  video.load();

  // 2. Setar novo src
  if (streamUrl.includes('supabase')) video.crossOrigin = 'anonymous';
  video.src = streamUrl;
  video.load();

  const onCanPlay = () => {
    if (cancelled) return;
    video.play().then(() => {
      if (cancelled) return;
      setMuted(false);
      setLoading(false);
    }).catch((err) => {
      if (!cancelled) setLoading(false);
    });
  };

  video.addEventListener('canplay', onCanPlay, { once: true });
  video.addEventListener('error', () => { if (!cancelled) setLoading(false); }, { once: true });

  return () => {
    cancelled = true;
    video.removeEventListener('canplay', onCanPlay);
    video.pause();
    video.removeAttribute('src');
    video.load();
  };
}, [streamUrl, isYouTube]);
```

No JSX do video:
```tsx
preload={streamUrl?.includes('.m3u8') ? 'metadata' : 'auto'}
```

---

## CONCLUSÃO

A demora no carregamento dos canais m3u8 é causada por uma combinação de fatores:

1. **Player:** Uso de `preload="auto"` em live, ausência de `pause()` antes de trocar src, e não aguardar `canplay` antes de `play()`.
2. **LiveTV:** Renderização de todos os canais sem virtualização + EPG XML parseado no main thread + `getCurrentProgramme` chamado por canal a cada render.
3. **Android TV:** Uso intenso de backdrop-filter e blur em hardware fraco.

As correções da **Prioridade 1** devem trazer melhoria perceptível imediata. As demais prioridades otimizam a experiência geral e a fluidez em TV Box.
