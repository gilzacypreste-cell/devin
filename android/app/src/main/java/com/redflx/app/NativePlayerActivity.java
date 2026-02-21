package com.redflx.app;

import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import androidx.annotation.OptIn;
import androidx.appcompat.app.AppCompatActivity;
import androidx.media3.common.C;
import androidx.media3.common.MediaItem;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.DefaultDataSource;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.hls.HlsMediaSource;
import androidx.media3.exoplayer.source.MediaSource;
import androidx.media3.exoplayer.source.ProgressiveMediaSource;
import androidx.media3.ui.PlayerView;

/**
 * Fullscreen ExoPlayer activity for native video playback.
 * Supports D-pad controls for TV Box / Fire Stick.
 * Receives url, title, position, isLive via Intent extras.
 * Returns final playback position via result Intent.
 * Uses HLS/Progressive MediaSource for compatibility and AudioFocus for TV Box.
 */
public class NativePlayerActivity extends AppCompatActivity {

    private static final String TAG = "NativePlayer";
    private static final boolean DEBUG_SHOW_ERROR = true; // Exibe erro na tela para diagnóstico

    private ExoPlayer player;
    private PlayerView playerView;
    private long startPosition = 0;
    private AudioManager audioManager;
    private boolean errorOverlayShown = false;
    private AudioFocusRequest audioFocusRequest;

    @OptIn(markerClass = UnstableApi.class)
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Capturar crashes não tratados — exibir na tela para diagnóstico
        if (DEBUG_SHOW_ERROR) {
            Thread.setDefaultUncaughtExceptionHandler((thread, throwable) -> {
                Log.e(TAG, "CRASH", throwable);
                String msg = throwable.getClass().getSimpleName() + ": " + throwable.getMessage();
                StringBuilder sb = new StringBuilder();
                for (StackTraceElement e : throwable.getStackTrace()) {
                    sb.append(e.toString()).append("\n");
                }
                runOnUiThread(() -> showErrorAndFinish(msg, sb.toString()));
            });
        }

        // Fullscreen immersive
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
        );

        setContentView(R.layout.activity_native_player);

        playerView = findViewById(R.id.player_view);

        // Read intent extras
        Intent intent = getIntent();
        String url = intent.getStringExtra("url");
        String title = intent.getStringExtra("title");
        startPosition = intent.getLongExtra("position", 0);
        boolean isLive = intent.getBooleanExtra("isLive", false);

        if (url == null || url.isEmpty()) {
            finishWithPosition(0);
            return;
        }

        try {
            // Audio focus — critical for TV Box
            audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                AudioAttributes audioAttrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MOVIE)
                    .build();
                audioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                    .setAudioAttributes(audioAttrs)
                    .setOnAudioFocusChangeListener(focusChange -> {
                        if (player != null) {
                            if (focusChange == AudioManager.AUDIOFOCUS_LOSS) {
                                player.setPlayWhenReady(false);
                            } else if (focusChange == AudioManager.AUDIOFOCUS_GAIN) {
                                player.setPlayWhenReady(true);
                            }
                        }
                    })
                    .build();
                audioManager.requestAudioFocus(audioFocusRequest);
            } else {
                audioManager.requestAudioFocus(null, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN);
            }

            // Build ExoPlayer with audio attributes
            player = new ExoPlayer.Builder(this).build();
            player.setAudioAttributes(
                new androidx.media3.common.AudioAttributes.Builder()
                    .setUsage(C.USAGE_MEDIA)
                    .setContentType(C.AUDIO_CONTENT_TYPE_MOVIE)
                    .build(),
                true
            );
            player.setVolume(1.0f);

            playerView.setPlayer(player);
            playerView.setUseController(true);
            playerView.setControllerShowTimeoutMs(5000);
            playerView.setControllerAutoShow(true);
            playerView.setShowBuffering(PlayerView.SHOW_BUFFERING_WHEN_PLAYING);

            // MediaSource with proper DataSource (HLS vs Progressive)
            DefaultHttpDataSource.Factory httpFactory = new DefaultHttpDataSource.Factory()
                .setAllowCrossProtocolRedirects(true)
                .setConnectTimeoutMs(15000)
                .setReadTimeoutMs(30000)
                .setUserAgent("RedflixTV/2.1");

            DefaultDataSource.Factory dataFactory = new DefaultDataSource.Factory(this, httpFactory);
            MediaItem mediaItem = new MediaItem.Builder().setUri(Uri.parse(url)).build();

            boolean isHLS = url.matches("(?i).*\\.m3u8(\\?.*)?$");
            MediaSource source;
            if (isHLS) {
                Log.d(TAG, "HLS stream");
                source = new HlsMediaSource.Factory(dataFactory)
                    .setAllowChunklessPreparation(true)
                    .createMediaSource(mediaItem);
            } else {
                Log.d(TAG, "Progressive stream (MP4/direct)");
                source = new ProgressiveMediaSource.Factory(dataFactory)
                    .createMediaSource(mediaItem);
            }

            player.setMediaSource(source);

            // Seek to saved position
            if (startPosition > 0 && !isLive) {
                player.seekTo(startPosition);
            }

            player.setPlayWhenReady(true);
            player.prepare();

            // Listen for playback end and errors
            player.addListener(new Player.Listener() {
                @Override
                public void onPlaybackStateChanged(int playbackState) {
                    if (playbackState == Player.STATE_ENDED) {
                        long pos = 0;
                        try {
                            if (player != null) pos = player.getCurrentPosition();
                        } catch (Exception ignored) {}
                        finishWithPosition(pos);
                    }
                }

                @Override
                public void onPlayerError(PlaybackException error) {
                    String errMsg = error != null ? error.getMessage() : "unknown";
                    Log.e(TAG, "Playback error: " + errMsg);
                    if (DEBUG_SHOW_ERROR && error != null) {
                        String cause = error.getCause() != null ? error.getCause().getMessage() : "";
                        StringBuilder sb = new StringBuilder();
                        for (StackTraceElement e : error.getStackTrace()) {
                            sb.append(e.toString()).append("\n");
                        }
                        runOnUiThread(() -> showErrorAndFinish("Playback: " + errMsg + (cause.isEmpty() ? "" : "\nCausa: " + cause), sb.toString()));
                        return;
                    }
                    final long pos;
                    try {
                        pos = (player != null) ? player.getCurrentPosition() : 0;
                    } catch (Exception e) {
                        runOnUiThread(() -> finishWithPosition(0));
                        return;
                    }
                    runOnUiThread(() -> finishWithPosition(pos));
                }
            });
        } catch (Exception e) {
            Log.e(TAG, "Failed to init player", e);
            if (DEBUG_SHOW_ERROR) {
                StringBuilder sb = new StringBuilder();
                for (StackTraceElement el : e.getStackTrace()) {
                    sb.append(el.toString()).append("\n");
                }
                showErrorAndFinish(e.getClass().getSimpleName() + ": " + e.getMessage(), sb.toString());
            } else {
                finishWithPosition(0);
            }
        }
    }

    /** Exibe erro na tela para diagnóstico — pressione Voltar ou OK para fechar */
    private void showErrorAndFinish(String message, String stackTrace) {
        errorOverlayShown = true;
        ViewGroup root = (ViewGroup) findViewById(android.R.id.content);
        if (root == null) return;

        FrameLayout overlay = new FrameLayout(this);
        overlay.setBackgroundColor(Color.parseColor("#1a0000"));
        overlay.setLayoutParams(new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        ScrollView scroll = new ScrollView(this);
        scroll.setPadding(48, 48, 48, 48);

        TextView title = new TextView(this);
        title.setText("ERRO — Redflix Debug");
        title.setTextColor(Color.parseColor("#E50914"));
        title.setTextSize(18);
        title.setPadding(0, 0, 0, 16);

        TextView msg = new TextView(this);
        msg.setText(message);
        msg.setTextColor(Color.WHITE);
        msg.setTextSize(14);
        msg.setPadding(0, 0, 0, 24);

        TextView stack = new TextView(this);
        stack.setText(stackTrace);
        stack.setTextColor(Color.parseColor("#AAAAAA"));
        stack.setTextSize(11);

        Button closeBtn = new Button(this);
        closeBtn.setText("Fechar (Voltar/OK)");
        closeBtn.setTextColor(Color.WHITE);
        closeBtn.setBackgroundColor(Color.parseColor("#E50914"));
        closeBtn.setPadding(64, 24, 64, 24);
        closeBtn.setOnClickListener(v -> finishWithPosition(0));
        closeBtn.setFocusable(true);
        closeBtn.requestFocus();

        android.widget.LinearLayout linear = new android.widget.LinearLayout(this);
        linear.setOrientation(android.widget.LinearLayout.VERTICAL);
        linear.addView(title);
        linear.addView(msg);
        linear.addView(stack);
        linear.addView(closeBtn);

        scroll.addView(linear);
        overlay.addView(scroll);
        root.addView(overlay);

        overlay.setFocusable(true);
        overlay.requestFocus();
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (errorOverlayShown && event.getAction() == KeyEvent.ACTION_DOWN) {
            if (event.getKeyCode() == KeyEvent.KEYCODE_BACK || event.getKeyCode() == KeyEvent.KEYCODE_ESCAPE
                || event.getKeyCode() == KeyEvent.KEYCODE_DPAD_CENTER || event.getKeyCode() == KeyEvent.KEYCODE_ENTER) {
                finishWithPosition(0);
                return true;
            }
        }
        return super.dispatchKeyEvent(event);
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (player == null) return super.onKeyDown(keyCode, event);

        switch (keyCode) {
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE:
            case KeyEvent.KEYCODE_DPAD_CENTER:
                if (player.isPlaying()) {
                    player.pause();
                } else {
                    player.play();
                }
                return true;

            case KeyEvent.KEYCODE_DPAD_LEFT:
                player.seekTo(Math.max(0, player.getCurrentPosition() - 10000));
                return true;

            case KeyEvent.KEYCODE_DPAD_RIGHT:
                player.seekTo(player.getCurrentPosition() + 10000);
                return true;

            case KeyEvent.KEYCODE_BACK:
            case KeyEvent.KEYCODE_ESCAPE:
                finishWithPosition(player.getCurrentPosition());
                return true;

            default:
                return super.onKeyDown(keyCode, event);
        }
    }

    private void finishWithPosition(long positionMs) {
        Intent result = new Intent();
        result.putExtra("position", positionMs);
        setResult(RESULT_OK, result);
        finish();
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (player != null) {
            player.pause();
        }
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        if (player != null) {
            player.release();
            player = null;
        }
        if (audioManager != null) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && audioFocusRequest != null) {
                audioManager.abandonAudioFocusRequest(audioFocusRequest);
            } else {
                audioManager.abandonAudioFocus(null);
            }
        }
    }
}
