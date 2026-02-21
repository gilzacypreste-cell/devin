@echo off
setlocal

echo ========================================================
echo [REDX DEBUG BUILD] GERADOR DE APK
echo ========================================================
echo.

echo [DEBUG] Verificando ambiente...
call node -v
if %ERRORLEVEL% neq 0 echo [AVISO] Node nao encontrado!
call java -version
if %ERRORLEVEL% neq 0 echo [AVISO] Java nao encontrado!
echo.

echo 1/3 - Empacotando Web UI...
call npm run build:tvbox
if %ERRORLEVEL% neq 0 (
    echo [ERRO] Falha no Vite! Pressione qualquer tecla para ver o erro...
    pause
    exit /b %ERRORLEVEL%
)
echo [OK] Vite construido.
pause

echo 2/3 - Sincronizando Capacitor...
call npx cap sync android
if %ERRORLEVEL% neq 0 (
    echo [ERRO] Falha no Sync! Pressione qualquer tecla para ver o erro...
    pause
    exit /b %ERRORLEVEL%
)
echo [OK] Sincronizado.
pause

echo 3/3 - Gradle Assemble...
cd android
call gradlew assembleDebug
if %ERRORLEVEL% neq 0 (
    echo [ERRO] Falha no Gradle! Pressione qualquer tecla para ver o erro...
    pause
    exit /b %ERRORLEVEL%
)
echo.
echo ========================================================
echo SUCESSO! Verifique a pasta:
echo android\app\build\outputs\apk\debug\redflixx.apk
echo ================= =======================================
cd ..
pause
