# Gerar APK com Android Studio

## Pré-requisitos

1. **Node.js** instalado (v18+)
2. **Android Studio** instalado (Arctic Fox ou superior)
3. **Arquivo .env** na raiz do projeto com:
   ```
   VITE_SUPABASE_URL=https://seu-projeto.supabase.co
   VITE_SUPABASE_ANON_KEY=sua-chave-anon
   ```

## Passo 1: Build do projeto web (TV Box)

No terminal, na pasta do projeto:

```bash
npm run build:tvbox
```

## Passo 2: Sincronizar com Android

```bash
npx cap sync android
```

## Passo 3: Abrir no Android Studio

1. Abra o **Android Studio**
2. **File → Open**
3. Navegue até a pasta `android` do projeto:
   ```
   c:\Users\Fabricio\Documents\importante\top\projetolimpo\redx---spatial-streaming\redx-clean\android
   ```
4. Aguarde o Gradle sincronizar

## Passo 4: Gerar o APK

### Debug (para testes)

1. **Build → Build Bundle(s) / APK(s) → Build APK(s)**
2. O APK será gerado em:
   ```
   android/app/build/outputs/apk/debug/redflix.apk
   ```

### Release (para distribuição)

1. **Build → Generate Signed Bundle / APK**
2. Escolha **APK**
3. Crie ou selecione um keystore
4. O APK será gerado em:
   ```
   android/app/build/outputs/apk/release/
   ```

## Instalar no TV Box Android

1. Copie o arquivo `.apk` para um pendrive ou use ADB
2. No TV Box, permita instalação de fontes desconhecidas
3. Instale o APK

## Comandos rápidos (terminal)

```bash
# Build completo
npm run build:tvbox && npx cap sync android

# Depois abra o Android Studio na pasta android/
```
