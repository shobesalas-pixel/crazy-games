package com.rdl.crazygames;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LocalTransportPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
