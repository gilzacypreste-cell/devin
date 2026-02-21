@echo off
del /f /q "public\index.html"
del /f /q "public\cordova.js"
del /f /q "public\cordova_plugins.js"
rmdir /s /q "public\assets"
echo Cleanup done.
