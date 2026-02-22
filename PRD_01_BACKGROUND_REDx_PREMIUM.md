# PRD_01 — Background REDX Premium

## 1. Código CSS completo

Arquivo: `src/redx-bg.css`

```css
:root {
  --redx-bg-darkest: #0B0618;
  --redx-bg-dark: #140A2E;
  --redx-bg-mid: #2A1158;
  --redx-bg-accent: #4C1D95;
  --redx-bg-glow: #6D28D9;
}

.redx-bg {
  position: fixed;
  inset: 0;
  z-index: -10;
  background:
    radial-gradient(ellipse 80% 60% at 50% 50%, var(--redx-bg-darkest) 0%, transparent 70%),
    radial-gradient(ellipse 100% 80% at 20% 20%, rgba(42, 17, 88, 0.5) 0%, transparent 50%),
    radial-gradient(ellipse 100% 80% at 80% 80%, rgba(77, 29, 149, 0.35) 0%, transparent 50%),
    radial-gradient(ellipse 120% 100% at 0% 50%, rgba(109, 40, 217, 0.2) 0%, transparent 45%),
    radial-gradient(ellipse 120% 100% at 100% 50%, rgba(109, 40, 217, 0.2) 0%, transparent 45%),
    linear-gradient(180deg, var(--redx-bg-darkest) 0%, var(--redx-bg-dark) 25%, var(--redx-bg-mid) 55%, var(--redx-bg-dark) 85%, var(--redx-bg-darkest) 100%);
  pointer-events: none;
}

.redx-bg.redx-bg--glow::before {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse 50% 40% at 50% 40%, rgba(109, 40, 217, 0.12) 0%, transparent 60%);
  pointer-events: none;
}
```

---

## 2. Explicação técnica breve

- **Paleta:** #0B0618 (escuro) → #6D28D9 (lilás) — identidade roxo/lilás premium
- **Estrutura:** Centro escuro (radial 80%×60%), glow lateral (radiais nas bordas), base linear vertical
- **Performance:** Apenas `linear-gradient` e `radial-gradient` — renderização GPU, sem main-thread
- **Sem:** backdrop-filter, blur, animação, vídeo, imagens
- **Compatível:** Android TV Box, hardware fraco

---

## 3. Exemplo de uso em React

```tsx
// Uso básico (fullscreen fixo)
<div className="redx-bg" aria-hidden="true" />

// Com glow central
<div className="redx-bg redx-bg--glow" aria-hidden="true" />

// Dentro de página fullscreen
function MyPage() {
  return (
    <div className="fixed inset-0 flex items-center justify-center">
      <div className="redx-bg redx-bg--glow" aria-hidden="true" />
      <div className="relative z-10">{/* conteúdo */}</div>
    </div>
  );
}
```

---

## 4. Versão Tailwind equivalente

Não é possível replicar exatamente com utilitários Tailwind (gradientes compostos). Use a classe `.redx-bg` ou variantes inline:

```tsx
<div
  className="fixed inset-0 -z-10 pointer-events-none"
  style={{
    background: `
      radial-gradient(ellipse 80% 60% at 50% 50%, #0B0618 0%, transparent 70%),
      radial-gradient(ellipse 100% 80% at 20% 20%, rgba(42,17,88,0.5) 0%, transparent 50%),
      radial-gradient(ellipse 100% 80% at 80% 80%, rgba(77,29,149,0.35) 0%, transparent 50%),
      linear-gradient(180deg, #0B0618 0%, #140A2E 25%, #2A1158 55%, #140A2E 85%, #0B0618 100%)
    `,
  }}
/>
```

**Recomendação:** Use o arquivo CSS `.redx-bg` para manter consistência e performance.

---

## Páginas onde o background está aplicado

| Página | Uso |
|--------|-----|
| App (main) | Home, Filmes, Séries — `.redx-bg redx-bg--glow` |
| WhoIsWatching | Tela "Quem está assistindo?" |
| Profiles | Gerenciar perfis |
| Login | Tela de login |
