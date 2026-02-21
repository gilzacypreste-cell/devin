package com.redflx.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;

import androidx.annotation.OptIn;
import androidx.appcompat.app.AppCompatActivity;
import androidx.media3.common.MediaItem;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.ui.PlayerView;

/**
 * Fullscreen ExoPlayer activity for native video playback.
 * Supports D-pad controls for TV Box / Fire Stick.
 * Receives url, title, position, isLive via Intent extras.
 * Returns final playback position via result Intent.
 */
public class NativePlayerActivity extends AppCompatActivity {

    private ExoPlayer player;
    private PlayerView playerView;
    private long startPosition = 0;

    @OptIn(markerClass = UnstableApi.class)
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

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

        // Build ExoPlayer
        player = new ExoPlayer.Builder(this).build();
        playerView.setPlayer(player);
        playerView.setUseController(true);
        playerView.setControllerShowTimeoutMs(5000);
        playerView.setControllerAutoShow(true);

        // Build media item
        MediaItem mediaItem = MediaItem.fromUri(Uri.parse(url));
        player.setMediaItem(mediaItem);

        // Seek to saved position
        if (startPosition > 0 && !isLive) {
            player.seekTo(startPosition);
        }

        player.setPlayWhenReady(true);
        player.prepare();

        // Listen for playback end
        player.addListener(new Player.Listener() {
            @Override
            public void onPlaybackStateChanged(int playbackState) {
                if (playbackState == Player.STATE_ENDED) {
                    finishWithPosition(player.getCurrentPosition());
                }
            }

            @Override
            public void onPlayerError(PlaybackException error) {
                finishWithPosition(player.getCurrentPosition());
            }
        });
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
    }
}
