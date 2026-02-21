# AUDITORIA TÉCNICA — localhost em Produção (TV Box / APK)

**Problema reportado:** O app instalado na TV Box exibe `http://localhost/assets/App-xxxxx.js` no erro.

**Objetivo:** Diagnosticar por que localhost aparece e garantir que o app em produção use apenas assets embarcados.

---

# 1. DIAGNÓSTICO TÉCNICO PROVÁVEL

## 1.1 Quando localhost é ESPERADO (não é bug)

| Cenário | Explicação |
|---------|------------|
| **Capacitor com androidScheme: 'http'** | O Capacitor usa `http://localhost` como origem do WebView quando `androidScheme` é `http`. Os assets são servidos localmente pelo bridge do Capacitor a partir dos arquivos no APK. A URL `http://localhost/assets/App-xxx.js` é a URL **correta** do script — é onde o browser/WebView carrega o arquivo. |
| **Erro reportando a URL do script** | Quando um erro ocorre, o stack trace mostra a URL do script que falhou. Se o script está em `http://localhost/assets/App-xxx.js`, isso é o **endereço real** do recurso no contexto do Capacitor — os arquivos estão no APK e são servidos via localhost. |

**Conclusão:** Em muitos casos, o localhost em **mensagens de erro** é esperado porque o Capacitor usa `http://localhost` como origem do app. O que importa é: **o app está carregando do dev server ou dos arquivos embarcados?**

## 1.2 Quando localhost indica PROBLEMA

| Cenário | Causa | Sintoma |
|---------|-------|---------|
| **server.url** | `capacitor.config` com `server.url: 'http://localhost:5173'` ou IP do dev | App tenta carregar do Vite dev server; falha em produção (sem dev server). |
| **Live reload ativo** | `npx cap run android --livereload` ou configuração persistente | APK foi gerado/testado com live reload; config pode ter ficado no build. |
| **Build com base errado** | Vite `base: 'http://localhost:5173/'` | Todos os assets teriam URL absoluta apontando para dev server. |
| **Assets não embarcados** | `cap sync` falhou ou não foi executado | `dist/` não foi copiado para `android/app/src/main/assets/public`; WebView tenta carregar e falha 404. |

---

# 2. ANÁLISE DAS CONFIGURAÇÕES ATUAIS

## 2.1 Vite (vite.config.ts)

| Propriedade | Valor atual | Impacto |
|-------------|-------------|---------|
| **base** | Não definido (default: `/`) | Assets gerados como `/assets/App-xxx.js`. Quando o documento está em `http://localhost/`, a URL resolvida é `http://localhost/assets/App-xxx.js`. |
| **build.rollupOptions** | manualChunks definidos | OK. |
| **assetsDir** | Não definido (default: `assets`) | OK. |
| **sourcemap** | `false` | OK para produção. |
| **server** | `port: 5173, host: true` | Usado apenas em `npm run dev`; não afeta o build. |

**Problema potencial:** Não há `base` explícito. Para Capacitor, o recomendado é `base: './'` para garantir paths relativos e evitar dependência de origem absoluta:

```ts
build: {
  base: './',  // Paths relativos: ./assets/App-xxx.js
  // ...
}
```

Com `base: './'`, os scripts no HTML seriam `./assets/index-xxx.js` em vez de `/assets/index-xxx.js`. Quando o documento está em `http://localhost/`, ambos resolvem para `http://localhost/assets/...`. A diferença é que **paths relativos** funcionam em qualquer origem (file://, capacitor://, http://).

## 2.2 Capacitor (capacitor.config.ts)

```ts
server: {
  androidScheme: 'http',
  cleartext: true,
}
```

| Propriedade | Valor | Significado |
|-------------|-------|-------------|
| **androidScheme** | `http` | WebView usa `http://` como scheme. O hostname padrão é `localhost`. |
| **cleartext** | `true` | Permite HTTP não criptografado; necessário para `http://localhost`. |
| **server.url** | **Não definido** | OK. Se estivesse definido, o app carregaria de URL externa (dev server). |

**capacitor.config.json** (em android/app/src/main/assets/): contém apenas `server: { androidScheme, cleartext }`. **Sem server.url** — correto para produção.

## 2.3 Diferença entre comandos

| Comando | O que faz | Resultado |
|---------|-----------|-----------|
| `npm run dev` | Inicia Vite dev server em `http://localhost:5173` | Código não minificado; hot reload; **não** gera `dist/`. |
| `npm run build` | Gera `dist/` com assets minificados | Produção; assets em `dist/assets/`. |
| `npm run preview` | Serve `dist/` em `http://localhost:4173` | Simula produção; **não** usa Capacitor. |
| `npx cap sync android` | Copia `dist/` para `android/app/src/main/assets/public` | Atualiza o que o APK vai servir. |
| `npx cap copy android` | Igual a sync, mas sem atualizar plugins | Copia apenas web assets. |
| `npx cap run android` | Build e executa no emulador/dispositivo | Usa assets embarcados. |
| `npx cap run android --livereload` | Executa com live reload | **Define server.url** temporariamente; app carrega do dev server. |

---

# 3. CENÁRIOS EM QUE localhost APARECE

| # | Cenário | localhost é problema? | Ação |
|---|---------|------------------------|------|
| 1 | Erro no script; stack trace mostra `http://localhost/assets/App-xxx.js` | Não | É a URL do script no Capacitor. O app está em produção. |
| 2 | `server.url` em capacitor.config | Sim | Remover `server.url`; nunca commitar. |
| 3 | APK instalado após `cap run --livereload` | Possível | Reinstalar APK gerado com `assembleDebug` sem live reload. |
| 4 | `base` no Vite apontando para dev server | Sim | `base` deve ser `'/'` ou `'./'`; nunca URL absoluta. |
| 5 | Assets não embarcados (sync falhou) | Sim | `cap sync` falhou; `dist/` não foi copiado. Verificar `android/app/src/main/assets/public`. |
| 6 | WebView com erro de CORS ou rede | Depende | Pode ser cleartext, mixed content ou firewall. |

---

# 4. CHECKLIST DE VERIFICAÇÃO

## 4.1 Antes do build

- [ ] `capacitor.config.ts` **não** tem `server.url`
- [ ] `capacitor.config.json` em `android/app/src/main/assets/` **não** tem `server.url`
- [ ] `vite.config.ts` tem `base: '/'` ou `base: './'` (não URL absoluta)
- [ ] `.env` ou `.env.production` com `VITE_SUPABASE_*` corretos

## 4.2 Durante o build

- [ ] `npm run build` completa sem erro
- [ ] `dist/index.html` existe e referencia `/assets/` ou `./assets/`
- [ ] `dist/assets/` contém `App-*.js`, `index-*.js`, etc.
- [ ] `npx cap sync android` completa sem erro

## 4.3 Após o sync

- [ ] `android/app/src/main/assets/public/index.html` existe
- [ ] `android/app/src/main/assets/public/assets/` contém os JS/CSS
- [ ] `android/app/src/main/assets/capacitor.config.json` **não** tem `server.url`

## 4.4 Validação do APK

- [ ] Descompactar APK: `unzip -l app-debug.apk | grep assets`
- [ ] Deve listar `assets/public/index.html`, `assets/public/assets/*.js` etc.
- [ ] Instalar APK em dispositivo **sem** dev server rodando
- [ ] App deve carregar sem depender de rede

---

# 5. CONFIGURAÇÃO CORRETA

## 5.1 vite.config.ts

```ts
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const isTvBox = mode === 'tvbox' || env.VITE_TVBOX === 'true';

  return {
    // Base: './' para Capacitor — paths relativos funcionam em qualquer origem
    base: './',
    server: {
      port: 5173,
      host: true,
      strictPort: false,
    },
    // ... resto igual
    build: {
      target: 'es2015',
      sourcemap: false,
      minify: 'terser',
      // ...
    },
  };
});
```

## 5.2 capacitor.config.ts

```ts
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.redflx.app',
  appName: 'Redflix',
  webDir: 'dist',
  server: {
    androidScheme: 'http',
    cleartext: true,
    // NUNCA definir server.url em produção
    // url: 'http://localhost:5173'  // ❌ Só para dev com --livereload
  },
  android: {
    allowMixedContent: true,
  },
};

export default config;
```

---

# 6. PASSO A PASSO SEGURO PARA REBUILD COMPLETO

```bash
# 1. Limpar builds anteriores
rm -rf dist
rm -rf android/app/build

# 2. Build de produção
npm run build

# 3. Verificar se dist foi gerado
ls -la dist/
ls -la dist/assets/

# 4. Verificar index.html gerado
cat dist/index.html | grep -E "script|link"

# 5. Sync para Android
npx cap sync android

# 6. Verificar assets no Android
ls -la android/app/src/main/assets/public/
ls -la android/app/src/main/assets/public/assets/

# 7. Verificar capacitor.config não tem server.url
cat android/app/src/main/assets/capacitor.config.json

# 8. Build do APK
cd android && ./gradlew assembleDebug
# (ou gradlew.bat no Windows)

# 9. APK gerado em:
# android/app/build/outputs/apk/debug/app-debug.apk
```

---

# 7. GARANTIR QUE NUNCA MAIS APAREÇA localhost (quando for problema)

## 7.1 Se o problema for server.url

1. **Nunca** commitar `server.url` no capacitor.config
2. Usar `--livereload` apenas em desenvolvimento; não gerar APK com live reload ativo
3. Adicionar script de verificação no CI:

```bash
# scripts/check-capacitor-config.sh
if grep -q '"url"' android/app/src/main/assets/capacitor.config.json 2>/dev/null; then
  echo "ERRO: server.url encontrado em capacitor.config.json"
  exit 1
fi
```

## 7.2 Se o problema for base incorreto

1. Garantir `base: './'` no vite.config.ts
2. Nunca usar `base: 'http://localhost:5173/'` ou similar

## 7.3 Se o problema for assets não embarcados

1. Sempre rodar `npx cap sync android` após `npm run build`
2. Incluir no script de build: `npm run build && npx cap sync android`

---

# 8. COMO VALIDAR QUE O APP ESTÁ 100% EMBARCADO

## 8.1 Verificação manual

1. **Descompactar o APK:**
   ```bash
   unzip -l app-debug.apk | grep "assets/public"
   ```
   Deve listar: `index.html`, `assets/*.js`, `assets/*.css`, etc.

2. **Modo avião:** Instalar o APK, ativar modo avião, abrir o app. Se carregar, os assets estão embarcados.

3. **Sem dev server:** Garantir que `npm run dev` **não** está rodando. Instalar APK e abrir. Se funcionar, não está usando dev server.

## 8.2 Verificação programática

No app, adicionar (apenas para debug):

```ts
// Em index.tsx ou App.tsx (remover em produção)
if (typeof window !== 'undefined') {
  console.log('[Capacitor] origin:', window.location.origin);
  // Se origin for http://localhost ou capacitor://localhost, é o esperado
  // Se for http://192.168.x.x:5173, está em dev server
}
```

## 8.3 Checklist final

- [ ] APK abre sem internet no primeiro load
- [ ] `window.location.origin` é `http://localhost` ou `capacitor://localhost` (não IP:porta)
- [ ] `capacitor.config.json` no APK não tem `server.url`
- [ ] `dist/` foi copiado para `android/app/src/main/assets/public` antes do build

---

# 9. RESUMO EXECUTIVO

| Pergunta | Resposta |
|----------|----------|
| **Por que localhost aparece?** | Com `androidScheme: 'http'`, o Capacitor usa `http://localhost` como origem. O stack trace mostra a URL do script — é o esperado. |
| **É problema?** | Só se `server.url` estiver definido ou os assets não estiverem no APK. |
| **Configuração atual** | `capacitor.config` não tem `server.url`. Vite não tem `base` explícito (default `/`). |
| **Recomendação** | Adicionar `base: './'` no Vite; manter `server.url` fora do config; validar rebuild com checklist. |

---

*Documento gerado por auditoria técnica. Capacitor usa localhost como hostname padrão para o WebView; a URL em erros pode ser o comportamento esperado quando os assets estão embarcados corretamente.*
