package com.redflx.app;

import android.content.Intent;
import android.util.Log;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import androidx.activity.result.ActivityResult;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;

@CapacitorPlugin(name = "NativePlayer")
public class NativePlayerPlugin extends Plugin {

    private static final String TAG = "NativePlayerPlugin";
    private PluginCall savedCall;
    private ActivityResultLauncher<Intent> playerLauncher;

    @Override
    public void load() {
        playerLauncher = getActivity().registerForActivityResult(
            new ActivityResultContracts.StartActivityForResult(),
            result -> {
                if (savedCall == null) return;

                long position = 0;
                if (result.getData() != null) {
                    position = result.getData().getLongExtra("position", 0);
                }

                JSObject ret = new JSObject();
                ret.put("position", position / 1000); // Convert ms to seconds
                savedCall.resolve(ret);
                savedCall = null;
            }
        );
    }

    @PluginMethod
    public void play(PluginCall call) {
        String url = call.getString("url", "");
        String title = call.getString("title", "");
        long position = (long) (call.getDouble("position", 0.0) * 1000); // Convert seconds to ms
        boolean isLive = call.getBoolean("isLive", false);

        if (url == null || url.isEmpty()) {
            call.reject("URL is required");
            return;
        }

        savedCall = call;

        Intent intent = new Intent(getActivity(), NativePlayerActivity.class);
        intent.putExtra("url", url);
        intent.putExtra("title", title);
        intent.putExtra("position", position);
        intent.putExtra("isLive", isLive);

        playerLauncher.launch(intent);
    }
}
