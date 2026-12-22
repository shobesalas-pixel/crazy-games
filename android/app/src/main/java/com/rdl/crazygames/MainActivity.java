package com.rdl.crazygames;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LocalTransportPlugin.class);
        super.onCreate(savedInstanceState);
        // Automatically create Downloads/retro games + guide file on first launch (no permission needed on Android 10+)
        final android.content.Context appCtx = getApplicationContext();
        new Thread(() -> LocalTransportPlugin.ensureRetroGamesFolder(appCtx)).start();
    }
}
