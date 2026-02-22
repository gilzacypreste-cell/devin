# PRD_BACKGROUND_ROXO_REDx

Background premium roxo/lilás para REDx — otimizado para Android TV Box.

---

## 1️⃣ Classe CSS: `.redx-background`

**Arquivo:** `src/redx-bg.css`

```css
.redx-background {
  position: fixed;
  inset: 0;
  z-index: -10;
  background:
    /* Radial 1/2: glow roxo nas laterais */
    radial-gradient(
      ellipse 200% 100% at 50% 50%,
      transparent 32%,
      rgba(109, 40, 217, 0.2) 48%,
      rgba(77, 29, 149, 0.12) 65%,
      transparent 78%
    ),
    /* Radial 2/2: centro escuro */
    radial-gradient(
      ellipse 75% 50% at 50% 48%,
      var(--redx-bg-darkest) 0%,
      var(--redx-bg-dark) 40%,
      transparent 72%
    ),
    /* Linear principal: base + cantos inferiores iluminados */
    linear-gradient(
      180deg,
      var(--redx-bg-darkest) 0%,
      var(--redx-bg-dark) 18%,
      var(--redx-bg-mid) 48%,
      var(--redx-bg-dark) 78%,
      rgba(77, 29, 149, 0.25) 92%,
      var(--redx-bg-darkest) 100%
    );
  pointer-events: none;
}
```

---

## 2️⃣ Código CSS completo

O arquivo `src/redx-bg.css` já contém a implementação. Variáveis usadas:

```css
:root {
  --redx-bg-darkest: #0B0618;
  --redx-bg-dark: #140A2E;
  --redx-bg-mid: #2A1158;
  --redx-bg-accent: #4C1D95;
  --redx-bg-glow: #6D28D9;
}
```

---

## 3️⃣ Versão compatível com Tailwind

Tailwind não suporta gradientes compostos (múltiplas camadas) via utilitários. Duas opções:

### Opção A: Classe CSS (recomendado)

```tsx
<div className="redx-background" aria-hidden="true" />
```

### Opção B: Inline style (fallback)

```tsx
<div
  className="fixed inset-0 -z-10 pointer-events-none"
  aria-hidden="true"
  style={{
    background: `
      radial-gradient(ellipse 200% 100% at 50% 50%, transparent 32%, rgba(109,40,217,0.2) 48%, rgba(77,29,149,0.12) 65%, transparent 78%),
      radial-gradient(ellipse 75% 50% at 50% 48%, #0B0618 0%, #140A2E 40%, transparent 72%),
      linear-gradient(180deg, #0B0618 0%, #140A2E 18%, #2A1158 48%, #140A2E 78%, rgba(77,29,149,0.25) 92%, #0B0618 100%)
    `,
  }}
/>
```

---

## 4️⃣ Exemplo de uso no React

```tsx
// Em qualquer página (Home, Movies, Series, Login, etc.)
function MyPage() {
  return (
    <div className="relative w-full min-h-screen">
      {/* Background premium roxo — TV Box safe */}
      <div className="redx-background" aria-hidden="true" />

      <div className="relative z-10">
        {/* Conteúdo da página */}
      </div>
    </div>
  );
}
```

### Migração do `.redx-bg` para `.redx-background`

Substituir:

```tsx
// Antes
<div className="redx-bg redx-bg--glow" aria-hidden="true" />

// Depois (PRD-compliant)
<div className="redx-background" aria-hidden="true" />
```

---

## 5️⃣ Por que é seguro para TV Box

| Regra PRD | Implementação |
|-----------|---------------|
| **Sem backdrop-filter** | Não usado |
| **Sem blur > 20px** | Nenhum blur |
| **Sem animação infinita** | Nenhuma animação |
| **Sem imagens grandes** | Apenas CSS |
| **Sem vídeo** | Apenas gradientes |
| **Máx 2 radiais + 1 linear** | Exatamente 2 radiais + 1 linear |

**Por que funciona bem em hardware fraco:**

1. **Gradientes são GPU-friendly** — `linear-gradient` e `radial-gradient` são renderizados pela GPU como texturas estáticas, sem processamento contínuo.
2. **Sem compositing pesado** — `backdrop-filter` e `filter: blur()` exigem re-renderização em tempo real; gradientes são pintados uma vez.
3. **Camadas limitadas** — 3 camadas de gradiente são triviais para qualquer GPU compatível com CSS.
4. **Sem repaints** — background fixo não dispara repaints ao rolar ou interagir.

---

## Paleta obrigatória

| Cor | Hex | Uso |
|-----|-----|-----|
| Centro escuro | `#0B0618` | Núcleo do background |
| Transição | `#140A2E` | Meio-tons |
| Roxo médio | `#2A1158` | Faixa central |
| Accent | `#4C1D95` | Glow lateral |
| Glow | `#6D28D9` | Laterais e cantos inferiores |

---

## Resultado visual

- Centro mais escuro (quase preto/azul profundo)
- Laterais com glow roxo/lilás suave
- Transição suave
- Cantos inferiores levemente mais iluminados
- Visual minimalista, sem textura, partículas ou ondas
