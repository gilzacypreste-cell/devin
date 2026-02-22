# Plano de Correção — Trailers Corrompidos no Banner

## 1. Diagnóstico (Análise das Causas)

### 1.1 Race condition — trailer não carregado a tempo
- **Problema:** O banner alterna em 5s (backdrop) + 15s (trailer). O `getMediaDetailsByID` é assíncrono e pode demorar. Quando `showTrailer=true` (após 5s), o `trailerKey` pode ainda ser `null` porque a requisição TMDB não terminou.
- **Sintoma:** Tela preta, iframe vazio ou trailer do slide anterior.
- **Evidência:** `fetchBannerSeriesByIds` retorna itens **sem** `trailer_key` (o `transformTMDBItem` não inclui vídeos). O trailer só vem de `getMediaDetailsByID`, que é chamado após o mount.

### 1.2 TMDB retorna vídeos removidos ou inválidos
- **Problema:** O TMDB pode retornar `key` de vídeos YouTube que foram removidos, privados ou restritos por região.
- **Sintoma:** "Este vídeo não está disponível" ou tela preta no embed.
- **Evidência:** Apenas 3 séries têm `TRAILER_OVERRIDES` (Prison Break, Suits, Wednesday). As demais (White Collar, Vikings, Breaking Bad, Dexter, Two and a Half Men) dependem 100% do TMDB.

### 1.3 URL completa em vez de ID
- **Problema:** `trailer_key` ou `trailer_url` no banco pode conter URL completa (`https://youtube.com/watch?v=xxx`) em vez de só o ID.
- **Sintoma:** Embed quebrado — `https://www.youtube.com/embed/https://youtube.com/watch?v=xxx` é inválido.
- **Evidência:** O `extractYoutubeVideoId` existe e é usado no HeroBanner, mas **não** em Details.tsx e TrailerBanner.tsx.

### 1.4 Uso direto de trailerKey sem validação
- **Problema:** Details.tsx e TrailerBanner.tsx usam `trailerKey` diretamente no `src` do iframe, sem `extractYoutubeVideoId`.
- **Sintoma:** Se vier URL ou string malformada, o embed falha.

### 1.5 Loop/playlist com ID inválido
- **Problema:** O embed usa `loop=1&playlist=${videoId}`. Se o ID for inválido, o YouTube não reproduz.
- **Sintoma:** Vídeo não inicia ou para após um play.

### 1.6 Cache de trailer incorreto
- **Problema:** O `trailerCache` no HeroBanner não persiste em localStorage (ao contrário do logoCache). Se o usuário navega rápido, pode ver trailer errado ou null.
- **Evidência:** HeroBanner usa `trailerCache.current` em memória; não há `localStorage.setItem` para trailers.

---

## 2. Plano de Correção

### Fase 1 — Validação e normalização (prioridade alta)

| # | Ação | Arquivo | Descrição |
|---|------|---------|-----------|
| 1.1 | Usar `extractYoutubeVideoId` em todos os embeds | `Details.tsx`, `TrailerBanner.tsx` | Garantir que o `src` do iframe receba sempre apenas o ID válido. Se `extractYoutubeVideoId(trailerKey)` retornar `null`, não renderizar o iframe. |
| 1.2 | Validar antes de mostrar trailer | `HeroBanner.tsx` | A condição já usa `extractYoutubeVideoId(trailerKey)` — manter. Garantir que `setTrailerKey` só receba ID válido ou `null`. |
| 1.3 | Normalizar ao salvar no cache | `HeroBanner.tsx` | Ao setar `trailerCache` e `setTrailerKey`, sempre usar `extractYoutubeVideoId(val) || null` para nunca armazenar URL completa. |

### Fase 2 — Expandir TRAILER_OVERRIDES (prioridade alta)

| # | Ação | Arquivo | Descrição |
|---|------|---------|-----------|
| 2.1 | Adicionar overrides para todas as séries do banner | `services/tmdb.ts` | Pesquisar manualmente no YouTube os trailers oficiais válidos para: White Collar (21510), Breaking Bad (1396), Vikings (44217), Dexter (1405), Two and a Half Men (2691). Atualizar `TRAILER_OVERRIDES`. |
| 2.2 | Sincronizar com tmdbSync | `services/tmdbSync.ts` | Manter `TRAILER_OVERRIDES` alinhado entre tmdb.ts e tmdbSync.ts (tmdbSync já tem Prison Break e Suits). |

### Fase 3 — Eliminar race condition (prioridade média)

| # | Ação | Arquivo | Descrição |
|---|------|---------|-----------|
| 3.1 | Pré-carregar trailers ao carregar banner | `HeroBanner.tsx` | Ao receber `bannerItems`, disparar em paralelo `getMediaDetailsByID` (ou `getTrailer`) para todos os itens. Popular `trailerCache` antes do primeiro slide chegar ao momento do trailer. |
| 3.2 | Só mostrar trailer quando houver key válida | `HeroBanner.tsx` | Se `showTrailer && !extractYoutubeVideoId(trailerKey)`, manter backdrop em vez de iframe vazio. Evitar tela preta. |
| 3.3 | Persistir trailer cache em localStorage | `HeroBanner.tsx` | Salvar `trailerCache` em localStorage (ex: `redx-trailer-cache-v1`) para que, em recarregamentos, os trailers já estejam disponíveis. |

### Fase 4 — Fallback e UX (prioridade média)

| # | Ação | Arquivo | Descrição |
|---|------|---------|-----------|
| 4.1 | Fallback: manter backdrop se trailer inválido | `HeroBanner.tsx` | Quando `showTrailer=true` mas `trailerKey` é null ou inválido, não mostrar iframe; manter a imagem de backdrop. |
| 4.2 | Log de trailers inválidos (dev) | `HeroBanner.tsx` | Em desenvolvimento, `console.warn` quando TMDB retorna trailer que `extractYoutubeVideoId` rejeita. |
| 4.3 | Verificar vídeos no YouTube | Manual | Testar cada key no navegador: `https://www.youtube.com/watch?v=KEY`. Se "não disponível", adicionar override com vídeo alternativo. |

### Fase 5 — Consistência em outros componentes (prioridade baixa)

| # | Ação | Arquivo | Descrição |
|---|------|---------|-----------|
| 5.1 | Details.tsx — usar extractYoutubeVideoId | `pages/Details.tsx` | Trocar `src={...trailerKey...}` por `src={...extractYoutubeVideoId(trailerKey) || trailerKey...}` e só renderizar iframe se houver ID válido. |
| 5.2 | TrailerBanner.tsx — usar extractYoutubeVideoId | `components/TrailerBanner.tsx` | Mesma correção. |
| 5.3 | Player.tsx — fallback trailer | `pages/Player.tsx` | Garantir que o fallback trailer também use `extractYoutubeVideoId`. |

---

## 3. Ordem de Execução Sugerida

1. **Fase 1** — Validação (1.1, 1.2, 1.3) — corrige embeds quebrados por URL.
2. **Fase 2** — Overrides (2.1, 2.2) — reduz dependência de vídeos TMDB potencialmente removidos.
3. **Fase 3** — Race condition (3.1, 3.2, 3.3) — trailers disponíveis a tempo.
4. **Fase 4** — Fallback (4.1, 4.2) — melhor UX quando trailer falha.
5. **Fase 5** — Consistência (5.1, 5.2, 5.3) — mesmo padrão em todo o app.

---

## 4. Checklist de Validação

Após as correções:

- [ ] HeroBanner: trailer aparece após 5s para cada série do banner.
- [ ] HeroBanner: não há tela preta; se trailer inválido, backdrop permanece.
- [ ] Details: botão "Trailer" abre iframe com vídeo válido.
- [ ] TrailerBanner: trailer reproduz corretamente.
- [ ] URLs completas em `trailer_url` no banco são tratadas (extractYoutubeVideoId).
- [ ] Todas as 8 séries do banner têm trailer funcional (override ou TMDB válido).

---

## 5. Referências

- `utils/youtubeUtils.ts` — `extractYoutubeVideoId`
- `services/tmdb.ts` — `TRAILER_OVERRIDES`, `getTrailer`, `getMediaDetailsByID`
- `components/HeroBanner.tsx` — fluxo logo + trailer
- TMDB Videos API: `append_to_response=videos`, `data.videos.results` ou `/tv/{id}/videos` → `data.results`
