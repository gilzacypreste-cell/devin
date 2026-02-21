# Guia de Instalação - Jellyfin TV Box

O aplicativo Android TV foi compilado com sucesso!
O arquivo APK está localizado na raiz deste projeto: `jellyfin-tvbox.apk`

## Como instalar na TV Box / Android TV

### Opção 1: Via Pen Drive (USB)
1.  Copie o arquivo `jellyfin-tvbox.apk` para um pen drive.
2.  Conecte o pen drive na sua TV Box.
3.  Use um gerenciador de arquivos na TV (ex: File Commander, X-plore) para localizar o APK.
4.  Selecione o arquivo e clique em **Instalar**.
    *   *Nota: Pode ser necessário permitir "Instalar de fontes desconhecidas" nas configurações de segurança da TV.*

### Opção 2: Via ADB (Rede ou USB)
Se você tiver o ADB configurado no seu computador e a TV em modo desenvolvedor:
1.  Abra o terminal na pasta deste projeto.
2.  Conecte-se à TV (se for via rede):
    ```powershell
    adb connect <IP_DA_SUA_TV>
    ```
3.  Instale o APK:
    ```powershell
    adb install jellyfin-tvbox.apk
    ```

## Sobre esta versão
*   Baseado no código oficial do Jellyfin Android TV.
*   Versão de desenvolvimento (Debug).
*   Otimizado para controle remoto (D-Pad).
