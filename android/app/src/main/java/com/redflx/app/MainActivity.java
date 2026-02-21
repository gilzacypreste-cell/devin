package com.redflx.app;

import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private static final String TAG = "RedflixTV";
    private boolean webViewReady = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(NativePlayerPlugin.class);
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().getDecorView().setFocusableInTouchMode(true);
        getWindow().getDecorView().requestFocus();

        new Handler(Looper.getMainLooper()).postDelayed(this::setupWebView, 1000);
    }

    private void setupWebView() {
        if (getBridge() == null || getBridge().getWebView() == null) {
            new Handler(Looper.getMainLooper()).postDelayed(this::setupWebView, 1000);
            return;
        }

        WebView webView = (WebView) getBridge().getWebView();
        webView.setFocusable(true);
        webView.setFocusableInTouchMode(true);
        webView.requestFocus();

        WebSettings settings = webView.getSettings();
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setLoadsImagesAutomatically(true);
        settings.setBlockNetworkImage(false);

        webViewReady = true;

        webView.setOnKeyListener((v, keyCode, event) -> {
            if (event.getAction() != KeyEvent.ACTION_DOWN) return false;
            if (keyCode == KeyEvent.KEYCODE_BACK) {
                handleBackButton();
                return true;
            }
            String jsKey = mapKey(keyCode);
            if (jsKey != null) {
                injectKey(jsKey);
                return true;
            }
            return false;
        });
    }

    @Override
    public void onResume() {
        super.onResume();
        if (getBridge() != null && getBridge().getWebView() != null) {
            View wv = getBridge().getWebView();
            wv.setFocusable(true);
            wv.setFocusableInTouchMode(true);
            wv.requestFocus();
        }
        getWindow().getDecorView().setFocusableInTouchMode(true);
        getWindow().getDecorView().requestFocus();
    }

    private String mapKey(int code) {
        switch (code) {
            case KeyEvent.KEYCODE_DPAD_UP:       return "ArrowUp";
            case KeyEvent.KEYCODE_DPAD_DOWN:     return "ArrowDown";
            case KeyEvent.KEYCODE_DPAD_LEFT:     return "ArrowLeft";
            case KeyEvent.KEYCODE_DPAD_RIGHT:    return "ArrowRight";
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_ENTER:
            case KeyEvent.KEYCODE_NUMPAD_ENTER:
            case KeyEvent.KEYCODE_BUTTON_A:      return "Enter";
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE:
            case KeyEvent.KEYCODE_MEDIA_PLAY:
            case KeyEvent.KEYCODE_MEDIA_PAUSE:   return " ";
            case KeyEvent.KEYCODE_MENU:          return "Menu";
            default:
                if (code >= KeyEvent.KEYCODE_0 && code <= KeyEvent.KEYCODE_9) {
                    return String.valueOf(code - KeyEvent.KEYCODE_0);
                }
                return null;
        }
    }

    // Centralizado: apenas setOnKeyListener no WebView injeta teclas (evita 2-3x por toque)
    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (event.getAction() != KeyEvent.ACTION_DOWN) {
            return super.dispatchKeyEvent(event);
        }
        int keyCode = event.getKeyCode();
        if (keyCode == KeyEvent.KEYCODE_BACK || keyCode == KeyEvent.KEYCODE_ESCAPE) {
            handleBackButton();
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    private void handleBackButton() {
        if (!webViewReady || getBridge() == null || getBridge().getWebView() == null) {
            finish();
            return;
        }
        WebView webView = (WebView) getBridge().getWebView();

        injectKey("Escape");

        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            String check = "(function(){ return window.__canExitApp === true ? 'yes' : 'no'; })()";
            webView.evaluateJavascript(check, value -> {
                if ("\"yes\"".equals(value)) {
                    finish();
                }
            });
        }, 200);
    }

    private void injectKey(String key) {
        if (!webViewReady || getBridge() == null || getBridge().getWebView() == null) return;
        WebView webView = (WebView) getBridge().getWebView();
        String safe = key.replace("\\", "\\\\").replace("'", "\\'");
        String js = "if(window.__dispatchTVKey__){window.__dispatchTVKey__('" + safe + "');}";
        try {
            webView.evaluateJavascript(js, null);
        } catch (Exception e) {
            try {
                webView.loadUrl("javascript:" + js);
            } catch (Exception e2) { /* ignore */ }
        }
    }
}
