package com.rdl.crazygames;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothServerSocket;
import android.bluetooth.BluetoothSocket;
import android.content.Context;
import android.os.Build;

import androidx.annotation.NonNull;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.android.gms.nearby.Nearby;
import com.google.android.gms.nearby.connection.AdvertisingOptions;
import com.google.android.gms.nearby.connection.ConnectionInfo;
import com.google.android.gms.nearby.connection.ConnectionLifecycleCallback;
import com.google.android.gms.nearby.connection.ConnectionResolution;
import com.google.android.gms.nearby.connection.ConnectionsClient;
import com.google.android.gms.nearby.connection.DiscoveredEndpointInfo;
import com.google.android.gms.nearby.connection.DiscoveryOptions;
import com.google.android.gms.nearby.connection.EndpointDiscoveryCallback;
import com.google.android.gms.nearby.connection.Payload;
import com.google.android.gms.nearby.connection.PayloadCallback;
import com.google.android.gms.nearby.connection.PayloadTransferUpdate;
import com.google.android.gms.nearby.connection.Strategy;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Native Android LocalTransport plugin for Crazy Games (Developer: R.D.L).
 * Implements:
 * 1) Google Nearby Connections API (Strategy.P2P_STAR — offline Wi-Fi Direct + BT)
 * 2) Bluetooth Classic RFCOMM sockets (newline-delimited JSON payloads)
 */
@CapacitorPlugin(
    name = "LocalTransport",
    permissions = {
        @Permission(alias = "location", strings = {
            Manifest.permission.ACCESS_FINE_LOCATION,
            Manifest.permission.ACCESS_COARSE_LOCATION
        }),
        @Permission(alias = "bluetooth", strings = {
            Manifest.permission.BLUETOOTH_SCAN,
            Manifest.permission.BLUETOOTH_ADVERTISE,
            Manifest.permission.BLUETOOTH_CONNECT
        }),
        @Permission(alias = "nearby", strings = {
            Manifest.permission.NEARBY_WIFI_DEVICES
        })
    }
)
public class LocalTransportPlugin extends Plugin {

    private static final String DEFAULT_SERVICE_ID = "com.rdl.crazygames";
    private static final String DEFAULT_BT_UUID = "8d6b4f20-4f7e-4b3a-9c52-1a2b3c4d5e6f";
    private static final String BT_SERVICE_NAME = "CrazyGames";

    private ConnectionsClient connectionsClient;
    private final Set<String> connectedEndpoints = Collections.synchronizedSet(new HashSet<>());
    private final List<BluetoothSocket> btSockets = Collections.synchronizedList(new ArrayList<>());
    private volatile BluetoothServerSocket btServerSocket;
    private final ExecutorService executor = Executors.newCachedThreadPool();

    private ConnectionsClient getNearby() {
        if (connectionsClient == null) {
            connectionsClient = Nearby.getConnectionsClient(getContext());
        }
        return connectionsClient;
    }

    private final PayloadCallback payloadCallback = new PayloadCallback() {
        @Override
        public void onPayloadReceived(@NonNull String endpointId, @NonNull Payload payload) {
            if (payload.getType() == Payload.Type.BYTES) {
                byte[] bytes = payload.asBytes();
                if (bytes != null) {
                    emitPacket(new String(bytes, StandardCharsets.UTF_8), "nearby", endpointId);
                }
            }
        }

        @Override
        public void onPayloadTransferUpdate(@NonNull String endpointId, @NonNull PayloadTransferUpdate update) {
            // Byte payloads arrive in a single chunk; nothing else required.
        }
    };

    private final ConnectionLifecycleCallback connectionLifecycleCallback = new ConnectionLifecycleCallback() {
        @Override
        public void onConnectionInitiated(@NonNull String endpointId, @NonNull ConnectionInfo info) {
            // Auto-accept local game room connections
            getNearby().acceptConnection(endpointId, payloadCallback);
        }

        @Override
        public void onConnectionResult(@NonNull String endpointId, @NonNull ConnectionResolution result) {
            if (result.getStatus().isSuccess()) {
                connectedEndpoints.add(endpointId);
                emitStatus("nearby", "peer_connected", endpointId);
            } else {
                emitStatus("nearby", "peer_failed", endpointId);
            }
        }

        @Override
        public void onDisconnected(@NonNull String endpointId) {
            connectedEndpoints.remove(endpointId);
            emitStatus("nearby", "peer_disconnected", endpointId);
        }
    };

    private final EndpointDiscoveryCallback endpointDiscoveryCallback = new EndpointDiscoveryCallback() {
        @Override
        public void onEndpointFound(@NonNull String endpointId, @NonNull DiscoveredEndpointInfo info) {
            getNearby().requestConnection(
                Build.MODEL != null ? Build.MODEL : "CrazyGames Player",
                endpointId,
                connectionLifecycleCallback
            );
        }

        @Override
        public void onEndpointLost(@NonNull String endpointId) {
            emitStatus("nearby", "endpoint_lost", endpointId);
        }
    };

    @PluginMethod
    public void startNearby(PluginCall call) {
        String serviceId = call.getString("serviceId", DEFAULT_SERVICE_ID);
        String role = call.getString("role", "host");
        String nickname = call.getString("nickname", Build.MODEL != null ? Build.MODEL : "CrazyGames");

        if (!hasRequiredNearbyPermissions()) {
            requestAllPermissions(call, "nearbyPermissionsCallback");
            return;
        }

        if ("client".equalsIgnoreCase(role)) {
            DiscoveryOptions options = new DiscoveryOptions.Builder()
                .setStrategy(Strategy.P2P_STAR)
                .build();
            getNearby().startDiscovery(serviceId, endpointDiscoveryCallback, options)
                .addOnSuccessListener(unused -> {
                    JSObject res = new JSObject();
                    res.put("status", "discovering");
                    res.put("serviceId", serviceId);
                    call.resolve(res);
                })
                .addOnFailureListener(e -> call.reject("Nearby discovery failed: " + e.getMessage(), e));
        } else {
            AdvertisingOptions options = new AdvertisingOptions.Builder()
                .setStrategy(Strategy.P2P_STAR)
                .build();
            getNearby().startAdvertising(nickname, serviceId, connectionLifecycleCallback, options)
                .addOnSuccessListener(unused -> {
                    JSObject res = new JSObject();
                    res.put("status", "advertising");
                    res.put("serviceId", serviceId);
                    call.resolve(res);
                })
                .addOnFailureListener(e -> call.reject("Nearby advertising failed: " + e.getMessage(), e));
        }
    }

    @PluginMethod
    public void stopNearby(PluginCall call) {
        try {
            ConnectionsClient c = getNearby();
            c.stopAdvertising();
            c.stopDiscovery();
            c.stopAllEndpoints();
            connectedEndpoints.clear();
        } catch (Exception ignored) {
        }
        call.resolve();
    }

    @SuppressLint("MissingPermission")
    @PluginMethod
    public void startBluetooth(PluginCall call) {
        String uuidStr = call.getString("serviceUuid", DEFAULT_BT_UUID);
        String role = call.getString("role", "host");
        String deviceAddress = call.getString("deviceAddress", null);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
            getPermissionState("bluetooth") != com.getcapacitor.PermissionState.GRANTED) {
            requestPermissionForAlias("bluetooth", call, "startBluetoothCallback");
            return;
        }

        BluetoothManager bm = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        BluetoothAdapter adapter = bm != null ? bm.getAdapter() : BluetoothAdapter.getDefaultAdapter();
        if (adapter == null) {
            call.reject("Bluetooth hardware is not available on this device.");
            return;
        }
        if (!adapter.isEnabled()) {
            call.reject("Please turn on Bluetooth first.");
            return;
        }

        UUID uuid = UUID.fromString(uuidStr);

        if ("client".equalsIgnoreCase(role)) {
            if (deviceAddress == null || deviceAddress.isEmpty()) {
                call.reject("Provide deviceAddress of the paired host phone.");
                return;
            }
            executor.execute(() -> {
                try {
                    BluetoothDevice device = adapter.getRemoteDevice(deviceAddress);
                    BluetoothSocket socket = device.createRfcommSocketToServiceRecord(uuid);
                    adapter.cancelDiscovery();
                    socket.connect();
                    btSockets.add(socket);
                    emitStatus("bluetooth", "peer_connected", deviceAddress);
                    listenBluetoothSocket(socket, deviceAddress);
                } catch (Exception e) {
                    emitStatus("bluetooth", "peer_failed", e.getMessage());
                }
            });
            JSObject res = new JSObject();
            res.put("status", "connecting");
            call.resolve(res);
        } else {
            executor.execute(() -> {
                try {
                    btServerSocket = adapter.listenUsingRfcommWithServiceRecord(BT_SERVICE_NAME, uuid);
                    emitStatus("bluetooth", "listening", uuidStr);
                    while (btServerSocket != null) {
                        BluetoothSocket socket = btServerSocket.accept();
                        if (socket != null) {
                            String addr = socket.getRemoteDevice() != null ? socket.getRemoteDevice().getAddress() : "peer";
                            btSockets.add(socket);
                            emitStatus("bluetooth", "peer_connected", addr);
                            executor.execute(() -> listenBluetoothSocket(socket, addr));
                        }
                    }
                } catch (Exception e) {
                    emitStatus("bluetooth", "stopped", e.getMessage());
                }
            });
            JSObject res = new JSObject();
            res.put("status", "listening");
            call.resolve(res);
        }
    }

    @PluginMethod
    public void stopBluetooth(PluginCall call) {
        try {
            if (btServerSocket != null) {
                btServerSocket.close();
                btServerSocket = null;
            }
        } catch (Exception ignored) {
        }
        synchronized (btSockets) {
            for (BluetoothSocket s : btSockets) {
                try {
                    s.close();
                } catch (Exception ignored) {
                }
            }
            btSockets.clear();
        }
        call.resolve();
    }

    @PluginMethod
    public void sendPayload(PluginCall call) {
        String mode = call.getString("mode", "nearby");
        String data = call.getString("data", "{}");

        if ("bluetooth".equalsIgnoreCase(mode)) {
            byte[] framed = (data + "\n").getBytes(StandardCharsets.UTF_8);
            executor.execute(() -> {
                synchronized (btSockets) {
                    for (BluetoothSocket s : btSockets) {
                        try {
                            OutputStream os = s.getOutputStream();
                            os.write(framed);
                            os.flush();
                        } catch (Exception ignored) {
                        }
                    }
                }
            });
            call.resolve();
            return;
        }

        List<String> targets;
        synchronized (connectedEndpoints) {
            targets = new ArrayList<>(connectedEndpoints);
        }
        if (targets.isEmpty()) {
            call.reject("No connected Nearby peers.");
            return;
        }
        Payload payload = Payload.fromBytes(data.getBytes(StandardCharsets.UTF_8));
        getNearby().sendPayload(targets, payload);
        call.resolve();
    }

    private void listenBluetoothSocket(BluetoothSocket socket, String peerId) {
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                emitPacket(line, "bluetooth", peerId);
            }
        } catch (Exception ignored) {
        } finally {
            btSockets.remove(socket);
            emitStatus("bluetooth", "peer_disconnected", peerId);
        }
    }

    @PermissionCallback
    private void nearbyPermissionsCallback(PluginCall call) {
        if (hasRequiredNearbyPermissions()) {
            startNearby(call);
        } else {
            call.reject("Nearby / Bluetooth / Location permissions are required.");
        }
    }

    @PermissionCallback
    private void startBluetoothCallback(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
            getPermissionState("bluetooth") == com.getcapacitor.PermissionState.GRANTED) {
            startBluetooth(call);
        } else {
            call.reject("Bluetooth permission is required.");
        }
    }

    private boolean hasRequiredNearbyPermissions() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return getPermissionState("nearby") == com.getcapacitor.PermissionState.GRANTED &&
                getPermissionState("bluetooth") == com.getcapacitor.PermissionState.GRANTED;
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            return getPermissionState("bluetooth") == com.getcapacitor.PermissionState.GRANTED &&
                getPermissionState("location") == com.getcapacitor.PermissionState.GRANTED;
        }
        return getPermissionState("location") == com.getcapacitor.PermissionState.GRANTED;
    }

    private void emitPacket(String json, String mode, String peerId) {
        JSObject ret = new JSObject();
        ret.put("data", json);
        ret.put("mode", mode);
        ret.put("peerId", peerId);
        notifyListeners("packet", ret);
    }

    private void emitStatus(String mode, String status, String info) {
        JSObject ret = new JSObject();
        ret.put("mode", mode);
        ret.put("status", status);
        ret.put("info", info != null ? info : "");
        notifyListeners("status", ret);
    }

    @Override
    protected void handleOnDestroy() {
        executor.shutdownNow();
        super.handleOnDestroy();
    }
}
