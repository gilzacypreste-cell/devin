@echo off
setlocal

echo ========================================================
echo [REDX SPATIAL STREAMING] GERADOR DE APK (ROBUSTO)
echo ========================================================
echo.

:: Verifica se a pasta android existe
if not exist "android" (
    echo [ERRO] Pasta 'android' nao encontrada.
    pause
    exit /b 1
)

echo [Paso 1/3] Construindo Web Assets (Vite)...
call npm run build:tvbox
if %ERRORLEVEL% neq 0 (
    echo.
    echo [ERRO] Falha no Comando: npm run build:tvbox
    echo O terminal permanecera aberto para voce ver o erro acima.
    pause
    exit /b %ERRORLEVEL%
)
echo [OK] Web Assets gerados.
echo.

echo [Paso 2/3] Sincronizando com Capacitor...
call npx cap sync android
if %ERRORLEVEL% neq 0 (
    echo.
    echo [ERRO] Falha no Comando: npx cap sync android
    pause
    exit /b %ERRORLEVEL%
)
echo [OK] Sincronizacao concluida.
echo.

echo [Paso 3/3] Compilando APK com Gradle (Aguarde)...
cd android
call gradlew assembleDebug
if %ERRORLEVEL% neq 0 (
    echo.
    echo [ERRO] Falha na compilacao do Gradle (Android).
    pause
    cd ..
    exit /b %ERRORLEVEL%
)
echo [OK] Gradle finalizado com sucesso.
echo.

echo ========================================================
echo SUCESSO! O seu APK foi gerado em:
echo android\app\build\outputs\apk\debug\redflixfinal-debug.apk
echo ========================================================
cd ..
echo.
echo Pressione qualquer tecla para fechar este terminal.
pause
