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

import com.getcapacitor.JSArray;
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
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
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
    private final Map<String, BluetoothSocket> btSocketByPeer = Collections.synchronizedMap(new HashMap<>());
    private volatile BluetoothServerSocket btServerSocket;
    private EmbeddedHttpHostServer embeddedHttpServer;
    private volatile boolean udpScanning = false;
    private java.net.DatagramSocket udpListenSocket;
    private volatile String hostMetaJson = null;
    private volatile boolean udpBeaconRunning = false;
    private android.net.wifi.WifiManager.MulticastLock multicastLock;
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
            JSObject ret = new JSObject();
            ret.put("id", endpointId);
            ret.put("name", info.getEndpointName());
            ret.put("mode", "nearby");
            ret.put("gameName", "Nearby Host");
            ret.put("avatarEmoji", "📡");
            notifyListeners("radar_peer", ret);
        }

        @Override
        public void onEndpointLost(@NonNull String endpointId) {
            emitStatus("nearby", "endpoint_lost", endpointId);
        }
    };

    @PluginMethod
    public void connectNearbyEndpoint(PluginCall call) {
        String endpointId = call.getString("endpointId", "");
        String nickname = call.getString("nickname", Build.MODEL != null ? Build.MODEL : "CrazyGames");
        if (endpointId == null || endpointId.isEmpty()) {
            call.reject("Missing endpointId.");
            return;
        }
        getNearby().requestConnection(nickname, endpointId, connectionLifecycleCallback)
            .addOnSuccessListener(unused -> {
                JSObject res = new JSObject();
                res.put("ok", true);
                call.resolve(res);
            })
            .addOnFailureListener(e -> call.reject("Failed to connect: " + e.getMessage(), e));
    }

    @PluginMethod
    public void getRadioStatus(PluginCall call) {
        boolean wifiOn = false;
        boolean btOn = false;
        boolean gpsOn = false;
        try {
            android.net.wifi.WifiManager wm = (android.net.wifi.WifiManager) getContext().getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            wifiOn = wm != null && wm.isWifiEnabled();
        } catch (Exception ignored) {}
        try {
            BluetoothManager bm = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
            BluetoothAdapter adapter = bm != null ? bm.getAdapter() : BluetoothAdapter.getDefaultAdapter();
            btOn = adapter != null && adapter.isEnabled();
        } catch (Exception ignored) {}
        try {
            android.location.LocationManager lm = (android.location.LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
            gpsOn = lm != null && (lm.isProviderEnabled(android.location.LocationManager.GPS_PROVIDER)
                || lm.isProviderEnabled(android.location.LocationManager.NETWORK_PROVIDER));
        } catch (Exception ignored) {}
        JSObject res = new JSObject();
        res.put("wifi", wifiOn);
        res.put("bluetooth", btOn);
        res.put("location", gpsOn);
        call.resolve(res);
    }

    @PluginMethod
    public void openRadioSettings(PluginCall call) {
        String which = call.getString("which", "wifi");
        String action = android.provider.Settings.ACTION_WIFI_SETTINGS;
        if ("bluetooth".equalsIgnoreCase(which)) action = android.provider.Settings.ACTION_BLUETOOTH_SETTINGS;
        else if ("location".equalsIgnoreCase(which)) action = android.provider.Settings.ACTION_LOCATION_SOURCE_SETTINGS;
        try {
            android.content.Intent i = new android.content.Intent(action);
            i.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not open settings: " + e.getMessage());
        }
    }

    @PluginMethod
    public void updateHostMeta(PluginCall call) {
        String name = call.getString("name", "Host");
        String gameName = call.getString("gameName", "Crazy Games");
        String roomCode = call.getString("roomCode", "");
        String avatar = call.getString("avatarEmoji", "👑");
        String url = call.getString("url", "");
        try {
            org.json.JSONObject j = new org.json.JSONObject();
            j.put("app", "crazygames");
            j.put("name", name);
            j.put("gameName", gameName);
            j.put("roomCode", roomCode);
            j.put("avatarEmoji", avatar);
            j.put("url", url);
            j.put("mode", "wifi_lan");
            hostMetaJson = j.toString();
            if (embeddedHttpServer != null) {
                embeddedHttpServer.setHostMetaJson(hostMetaJson);
            }
            startUdpBeaconIfNeeded();
            call.resolve();
        } catch (Exception e) {
            call.reject("Meta update failed: " + e.getMessage());
        }
    }

    private Set<String> getOwnLocalIps() {
        Set<String> own = new HashSet<>();
        for (String[] entry : EmbeddedHttpHostServer.collectLocalIpEntries()) {
            own.add(entry[0]);
        }
        own.add("127.0.0.1");
        return own;
    }

    private List<java.net.InetAddress> getBroadcastTargets() {
        List<java.net.InetAddress> targets = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        try {
            for (java.net.NetworkInterface nif : Collections.list(java.net.NetworkInterface.getNetworkInterfaces())) {
                if (!nif.isUp() || nif.isLoopback()) continue;
                String name = nif.getName() != null ? nif.getName().toLowerCase(java.util.Locale.US) : "";
                if (name.startsWith("rmnet") || name.startsWith("ccmni") || name.startsWith("tun")
                        || name.startsWith("tap") || name.startsWith("ppp") || name.startsWith("dummy")) {
                    continue;
                }
                for (java.net.InterfaceAddress ia : nif.getInterfaceAddresses()) {
                    java.net.InetAddress bcast = ia.getBroadcast();
                    if (bcast instanceof java.net.Inet4Address) {
                        String host = bcast.getHostAddress();
                        if (host != null && seen.add(host)) {
                            targets.add(bcast);
                        }
                    }
                }
            }
        } catch (Exception ignored) {}
        try {
            if (seen.add("255.255.255.255")) {
                targets.add(java.net.InetAddress.getByName("255.255.255.255"));
            }
        } catch (Exception ignored) {}
        return targets;
    }

    private void emitRadarPeerFromMeta(org.json.JSONObject j, String senderIp) {
        if (!"crazygames".equals(j.optString("app"))) return;
        String cleanSender = senderIp != null ? senderIp.trim() : "";
        if (!cleanSender.isEmpty() && getOwnLocalIps().contains(cleanSender)) return;
        String resolvedUrl = !cleanSender.isEmpty()
            ? "http://" + cleanSender + ":8088"
            : j.optString("url", "");
        if (resolvedUrl.isEmpty()) return;
        JSObject ret = new JSObject();
        ret.put("id", resolvedUrl);
        ret.put("name", j.optString("name", "Host"));
        ret.put("gameName", j.optString("gameName", "Room"));
        ret.put("roomCode", j.optString("roomCode", ""));
        ret.put("avatarEmoji", j.optString("avatarEmoji", "👑"));
        ret.put("url", resolvedUrl);
        ret.put("mode", "wifi_lan");
        notifyListeners("radar_peer", ret);
    }

    private void probeHttpTarget(String ip) {
        if (!udpScanning || ip == null || ip.isEmpty() || getOwnLocalIps().contains(ip)) return;
        java.net.HttpURLConnection conn = null;
        try {
            java.net.URL u = new java.net.URL("http://" + ip + ":8088/api/info");
            conn = (java.net.HttpURLConnection) u.openConnection();
            conn.setConnectTimeout(450);
            conn.setReadTimeout(450);
            conn.setRequestMethod("GET");
            if (conn.getResponseCode() != 200) return;
            java.io.InputStream is = conn.getInputStream();
            java.io.ByteArrayOutputStream bos = new java.io.ByteArrayOutputStream();
            byte[] buf = new byte[1024];
            int n;
            while ((n = is.read(buf)) != -1) bos.write(buf, 0, n);
            is.close();
            org.json.JSONObject root = new org.json.JSONObject(new String(bos.toByteArray(), StandardCharsets.UTF_8));
            org.json.JSONObject meta = root.optJSONObject("hostMeta");
            if (meta != null) {
                emitRadarPeerFromMeta(meta, ip);
            }
        } catch (Exception ignored) {
        } finally {
            if (conn != null) {
                try { conn.disconnect(); } catch (Exception ignored) {}
            }
        }
    }

    private void startHttpProbeForRadar() {
        executor.execute(() -> {
            Set<String> own = getOwnLocalIps();
            List<String> priority = new ArrayList<>();
            List<String> prefixes = new ArrayList<>();
            // 1. Always probe DHCP gateway first (instant Hotspot Host discovery!)
            try {
                android.net.wifi.WifiManager wm = (android.net.wifi.WifiManager) getContext()
                    .getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                if (wm != null && wm.getDhcpInfo() != null && wm.getDhcpInfo().gateway != 0) {
                    int gw = wm.getDhcpInfo().gateway;
                    String gwIp = (gw & 0xFF) + "." + ((gw >> 8) & 0xFF) + "."
                        + ((gw >> 16) & 0xFF) + "." + ((gw >> 24) & 0xFF);
                    if (!own.contains(gwIp)) priority.add(gwIp);
                }
            } catch (Exception ignored) {}

            // 2. Collect /24 prefixes from local Wi-Fi / Hotspot IPs
            for (String ip : own) {
                if ("127.0.0.1".equals(ip)) continue;
                int lastDot = ip.lastIndexOf('.');
                if (lastDot > 0) {
                    String pref = ip.substring(0, lastDot + 1);
                    if (!prefixes.contains(pref)) prefixes.add(pref);
                    String gwCandidate = pref + "1";
                    if (!own.contains(gwCandidate) && !priority.contains(gwCandidate)) {
                        priority.add(gwCandidate);
                    }
                }
            }

            // Probe priority hosts right away
            for (String ip : priority) {
                if (!udpScanning) return;
                executor.execute(() -> probeHttpTarget(ip));
            }

            // 3. Fast batched /24 sweep (catches any client host even if UDP broadcast is blocked!)
            for (String pref : prefixes) {
                java.util.concurrent.ExecutorService probePool = Executors.newFixedThreadPool(16);
                try {
                    for (int i = 1; i <= 254 && udpScanning; i++) {
                        final String candidate = pref + i;
                        if (own.contains(candidate) || priority.contains(candidate)) continue;
                        probePool.execute(() -> probeHttpTarget(candidate));
                    }
                    probePool.shutdown();
                    probePool.awaitTermination(8, java.util.concurrent.TimeUnit.SECONDS);
                } catch (Exception ignored) {
                } finally {
                    probePool.shutdownNow();
                }
            }
        });
    }

    private void acquireMulticastLock() {
        try {
            android.net.wifi.WifiManager wm = (android.net.wifi.WifiManager) getContext()
                .getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            if (wm != null && multicastLock == null) {
                multicastLock = wm.createMulticastLock("CrazyGamesRadar");
                multicastLock.setReferenceCounted(false);
            }
            if (multicastLock != null && !multicastLock.isHeld()) {
                multicastLock.acquire();
            }
        } catch (Exception ignored) {}
    }

    private void releaseMulticastLock() {
        try {
            if (multicastLock != null && multicastLock.isHeld()) {
                multicastLock.release();
            }
        } catch (Exception ignored) {}
    }

    private void startUdpBeaconIfNeeded() {
        if (udpBeaconRunning) return;
        udpBeaconRunning = true;
        executor.execute(() -> {
            try (java.net.DatagramSocket ds = new java.net.DatagramSocket()) {
                ds.setBroadcast(true);
                while (udpBeaconRunning && embeddedHttpServer != null) {
                    String payload = hostMetaJson;
                    if (payload != null) {
                        byte[] buf = payload.getBytes(StandardCharsets.UTF_8);
                        for (java.net.InetAddress target : getBroadcastTargets()) {
                            try {
                                java.net.DatagramPacket p = new java.net.DatagramPacket(buf, buf.length, target, 8089);
                                ds.send(p);
                            } catch (Exception ignored) {}
                        }
                    }
                    Thread.sleep(1500);
                }
            } catch (Exception ignored) {
            } finally {
                udpBeaconRunning = false;
            }
        });
    }

    @PluginMethod
    public void startUdpDiscovery(PluginCall call) {
        if (udpScanning) {
            startHttpProbeForRadar();
            call.resolve();
            return;
        }
        udpScanning = true;
        acquireMulticastLock();
        startHttpProbeForRadar();
        executor.execute(() -> {
            try {
                udpListenSocket = new java.net.DatagramSocket(null);
                udpListenSocket.setReuseAddress(true);
                udpListenSocket.bind(new java.net.InetSocketAddress(8089));
                udpListenSocket.setBroadcast(true);
                byte[] buf = new byte[2048];
                while (udpScanning) {
                    java.net.DatagramPacket pkt = new java.net.DatagramPacket(buf, buf.length);
                    udpListenSocket.receive(pkt);
                    String senderIp = pkt.getAddress() != null ? pkt.getAddress().getHostAddress() : "";
                    String str = new String(pkt.getData(), 0, pkt.getLength(), StandardCharsets.UTF_8);
                    try {
                        org.json.JSONObject j = new org.json.JSONObject(str);
                        emitRadarPeerFromMeta(j, senderIp);
                    } catch (Exception ignored) {}
                }
            } catch (Exception ignored) {
            } finally {
                udpScanning = false;
                releaseMulticastLock();
                if (udpListenSocket != null) {
                    try { udpListenSocket.close(); } catch (Exception ignored) {}
                    udpListenSocket = null;
                }
            }
        });
        call.resolve();
    }

    @PluginMethod
    public void stopUdpDiscovery(PluginCall call) {
        udpScanning = false;
        releaseMulticastLock();
        if (udpListenSocket != null) {
            try { udpListenSocket.close(); } catch (Exception ignored) {}
            udpListenSocket = null;
        }
        call.resolve();
    }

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
                .addOnFailureListener(e -> {
                    String msg = e.getMessage() != null ? e.getMessage() : "unknown error";
                    if (msg.contains("8007") || msg.contains("STATUS_RADIO_ERROR")) {
                        call.reject("Turn ON Bluetooth & Location first for Nearby P2P (or use Wi-Fi / Hotspot mode!).", e);
                    } else {
                        call.reject("Nearby discovery failed: " + msg, e);
                    }
                });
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
                .addOnFailureListener(e -> {
                    String msg = e.getMessage() != null ? e.getMessage() : "unknown error";
                    if (msg.contains("8007") || msg.contains("STATUS_RADIO_ERROR")) {
                        call.reject("Turn ON Bluetooth & Location first for Nearby P2P (or use Wi-Fi / Hotspot mode!).", e);
                    } else {
                        call.reject("Nearby advertising failed: " + msg, e);
                    }
                });
        }
    }

    private java.io.File findAccessiblePpssppIni() {
        java.io.File ext = android.os.Environment.getExternalStorageDirectory();
        java.io.File dl = android.os.Environment.getExternalStoragePublicDirectory(
            android.os.Environment.DIRECTORY_DOWNLOADS
        );
        java.io.File docs = android.os.Environment.getExternalStoragePublicDirectory(
            android.os.Environment.DIRECTORY_DOCUMENTS
        );
        java.io.File[] candidates = new java.io.File[] {
            new java.io.File(ext, "PSP/SYSTEM/ppsspp.ini"),
            new java.io.File(ext, "PSP/PSP/SYSTEM/ppsspp.ini"),
            new java.io.File(dl, "PSP/SYSTEM/ppsspp.ini"),
            new java.io.File(dl, "PSP/PSP/SYSTEM/ppsspp.ini"),
            new java.io.File(dl, "retro games/PSP/SYSTEM/ppsspp.ini"),
            new java.io.File(dl, "retro games/PSP/PSP/SYSTEM/ppsspp.ini"),
            new java.io.File(docs, "PSP/SYSTEM/ppsspp.ini"),
            new java.io.File(docs, "PSP/PSP/SYSTEM/ppsspp.ini"),
            new java.io.File(dl, "SYSTEM/ppsspp.ini"),
        };
        for (java.io.File f : candidates) {
            if (f.exists() && f.isFile() && f.canRead() && f.canWrite()) {
                return f;
            }
        }
        return null;
    }

    private String generateUniqueLocalMac() {
        java.util.Random rnd = new java.util.Random();
        return String.format(java.util.Locale.US, "02:%02x:%02x:%02x:%02x:%02x",
            rnd.nextInt(256), rnd.nextInt(256), rnd.nextInt(256), rnd.nextInt(256), rnd.nextInt(256));
    }

    private boolean applyPpssppAdHocConfig(java.io.File iniFile, String hostIp, boolean isHost) {
        try {
            byte[] rawBytes;
            try (java.io.FileInputStream fis = new java.io.FileInputStream(iniFile);
                 java.io.ByteArrayOutputStream bos = new java.io.ByteArrayOutputStream()) {
                byte[] buf = new byte[4096];
                int n;
                while ((n = fis.read(buf)) != -1) bos.write(buf, 0, n);
                rawBytes = bos.toByteArray();
            }
            String raw = new String(rawBytes, StandardCharsets.UTF_8);
            String eol = raw.contains("\r\n") ? "\r\n" : "\n";
            String[] split = raw.split("\\r?\\n", -1);
            List<String> lines = new ArrayList<>();
            Collections.addAll(lines, split);

            boolean inNetwork = false;
            boolean networkFound = false;
            boolean hasWlan = false;
            boolean hasServer = false;
            boolean hasIp = false;
            boolean hasMac = false;
            int insertIdx = -1;
            Set<String> defaultMacs = new HashSet<>();
            Collections.addAll(defaultMacs, "", "00:00:00:00:00:00", "01:02:03:04:05:06", "9a:b2:c3:d4:e5:f6");

            for (int i = 0; i < lines.size(); i++) {
                String line = lines.get(i);
                String trimmed = line.trim();
                if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
                    if (inNetwork) insertIdx = i;
                    inNetwork = trimmed.equalsIgnoreCase("[Network]");
                    if (inNetwork) networkFound = true;
                    continue;
                }
                if (!inNetwork) continue;
                int eq = line.indexOf('=');
                if (eq < 0) continue;
                String key = line.substring(0, eq).trim().toLowerCase(java.util.Locale.US);
                String val = line.substring(eq + 1).trim();
                if ("enablewlan".equals(key)) {
                    lines.set(i, "EnableWlan = True");
                    hasWlan = true;
                } else if ("enableadhocserver".equals(key)) {
                    lines.set(i, "EnableAdhocServer = " + (isHost ? "True" : "False"));
                    hasServer = true;
                } else if ("proadhocserver".equals(key)) {
                    lines.set(i, "proAdhocServer = " + hostIp);
                    hasIp = true;
                } else if ("macaddress".equals(key)) {
                    hasMac = true;
                    if (defaultMacs.contains(val.toLowerCase(java.util.Locale.US))) {
                        lines.set(i, "MacAddress = " + generateUniqueLocalMac());
                    }
                }
            }

            List<String> missing = new ArrayList<>();
            if (!hasWlan) missing.add("EnableWlan = True");
            if (!hasServer) missing.add("EnableAdhocServer = " + (isHost ? "True" : "False"));
            if (!hasIp) missing.add("proAdhocServer = " + hostIp);
            if (!hasMac) missing.add("MacAddress = " + generateUniqueLocalMac());

            if (!networkFound) {
                if (!lines.isEmpty() && !lines.get(lines.size() - 1).trim().isEmpty()) {
                    lines.add("");
                }
                lines.add("[Network]");
                lines.addAll(missing);
            } else if (!missing.isEmpty()) {
                if (insertIdx >= 0) {
                    lines.addAll(insertIdx, missing);
                } else {
                    lines.addAll(missing);
                }
            }

            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < lines.size(); i++) {
                if (i > 0) sb.append(eol);
                sb.append(lines.get(i));
            }
            try (java.io.FileOutputStream fos = new java.io.FileOutputStream(iniFile)) {
                fos.write(sb.toString().getBytes(StandardCharsets.UTF_8));
            }
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    private String findPpssppPackage() {
        android.content.pm.PackageManager pm = getContext().getPackageManager();
        String[] pkgs = new String[] { "org.ppsspp.ppsspp", "org.ppsspp.ppssppgold" };
        for (String p : pkgs) {
            if (pm.getLaunchIntentForPackage(p) != null) return p;
        }
        return null;
    }

    @PluginMethod
    public void configurePpsspp(PluginCall call) {
        String hostIp = call.getString("hostIp", "");
        boolean isHost = call.getBoolean("isHost", false);
        String cleanIp = hostIp != null ? hostIp.trim() : "";
        boolean needsStorage = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
            && !android.os.Environment.isExternalStorageManager();
        JSObject res = new JSObject();
        if (cleanIp.isEmpty()) {
            res.put("ok", false);
            res.put("configured", false);
            res.put("reason", "missing_ip");
            call.resolve(res);
            return;
        }
        java.io.File iniFile = findAccessiblePpssppIni();
        if (iniFile == null) {
            res.put("ok", true);
            res.put("configured", false);
            res.put("needsStoragePermission", needsStorage);
            res.put("reason", needsStorage ? "needs_storage_permission" : "default_scoped_folder");
            call.resolve(res);
            return;
        }
        boolean ok = applyPpssppAdHocConfig(iniFile, cleanIp, isHost);
        res.put("ok", ok);
        res.put("configured", ok);
        res.put("path", iniFile.getAbsolutePath());
        res.put("hostIp", cleanIp);
        res.put("isHost", isHost);
        call.resolve(res);
    }

    @PluginMethod
    public void openPpsspp(PluginCall call) {
        String hostIp = call.getString("hostIp", "");
        boolean isHost = call.getBoolean("isHost", false);
        boolean autoConfigure = call.getBoolean("autoConfigure", true);
        String cleanIp = hostIp != null ? hostIp.trim() : "";

        boolean configured = false;
        String configPath = "";
        if (autoConfigure && !cleanIp.isEmpty()) {
            java.io.File iniFile = findAccessiblePpssppIni();
            if (iniFile != null && applyPpssppAdHocConfig(iniFile, cleanIp, isHost)) {
                configured = true;
                configPath = iniFile.getAbsolutePath();
            }
        }

        String targetPkg = findPpssppPackage();
        if (targetPkg == null) {
            try {
                android.content.Intent store = new android.content.Intent(
                    android.content.Intent.ACTION_VIEW,
                    android.net.Uri.parse("https://play.google.com/store/apps/details?id=org.ppsspp.ppsspp")
                );
                store.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(store);
            } catch (Exception ignored) {}
            JSObject res = new JSObject();
            res.put("ok", false);
            res.put("installed", false);
            res.put("configured", configured);
            res.put("configPath", configPath);
            res.put("message", "PPSSPP is not installed yet — opened Play Store.");
            call.resolve(res);
            return;
        }

        try {
            android.content.Intent launch = getContext().getPackageManager().getLaunchIntentForPackage(targetPkg);
            if (launch != null) {
                launch.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(launch);
            }
            JSObject res = new JSObject();
            res.put("ok", true);
            res.put("installed", true);
            res.put("package", targetPkg);
            res.put("configured", configured);
            res.put("configPath", configPath);
            call.resolve(res);
        } catch (Exception e) {
            call.reject("Could not open PPSSPP: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void launchInPPSSPP(PluginCall call) {
        String rawName = call.getString("fileName", "");
        String hostIp = call.getString("hostIp", "");
        boolean isHost = call.getBoolean("isHost", false);
        if (rawName == null || rawName.isEmpty()) {
            call.reject("Missing ROM filename.");
            return;
        }
        String safeName = new java.io.File(rawName).getName();
        java.io.File downloads = android.os.Environment.getExternalStoragePublicDirectory(
            android.os.Environment.DIRECTORY_DOWNLOADS
        );
        java.io.File romFile = new java.io.File(new java.io.File(downloads, "retro games"), safeName);
        if (!romFile.exists()) {
            call.reject("File not found in Downloads/retro games: " + safeName);
            return;
        }

        boolean configured = false;
        String configPath = "";
        String cleanIp = hostIp != null ? hostIp.trim() : "";
        if (!cleanIp.isEmpty()) {
            java.io.File iniFile = findAccessiblePpssppIni();
            if (iniFile != null && applyPpssppAdHocConfig(iniFile, cleanIp, isHost)) {
                configured = true;
                configPath = iniFile.getAbsolutePath();
            }
        }

        String targetPkg = findPpssppPackage();
        if (targetPkg == null) {
            try {
                android.content.Intent store = new android.content.Intent(
                    android.content.Intent.ACTION_VIEW,
                    android.net.Uri.parse("https://play.google.com/store/apps/details?id=org.ppsspp.ppsspp")
                );
                store.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(store);
            } catch (Exception ignored) {
            }
            JSObject res = new JSObject();
            res.put("ok", false);
            res.put("installed", false);
            res.put("configured", configured);
            res.put("configPath", configPath);
            res.put("message", "PPSSPP is not installed yet — opened Play Store.");
            call.resolve(res);
            return;
        }

        try {
            android.net.Uri uri = androidx.core.content.FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                romFile
            );
            android.content.Intent intent = new android.content.Intent(android.content.Intent.ACTION_VIEW);
            intent.setComponent(new android.content.ComponentName(targetPkg, "org.ppsspp.ppsspp.PpssppActivity"));
            intent.setDataAndType(uri, "*/*");
            intent.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK | android.content.Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getContext().startActivity(intent);
            JSObject res = new JSObject();
            res.put("ok", true);
            res.put("installed", true);
            res.put("package", targetPkg);
            res.put("configured", configured);
            res.put("configPath", configPath);
            call.resolve(res);
        } catch (Exception e) {
            call.reject("Could not launch PPSSPP: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void getPpssppStatus(PluginCall call) {
        String found = findPpssppPackage();
        java.io.File iniFile = findAccessiblePpssppIni();
        JSObject res = new JSObject();
        res.put("installed", found != null);
        res.put("package", found != null ? found : "");
        res.put("iniFound", iniFile != null);
        res.put("iniPath", iniFile != null ? iniFile.getAbsolutePath() : "");
        call.resolve(res);
    }

    @PluginMethod
    public void requestStoragePermission(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && !android.os.Environment.isExternalStorageManager()) {
            try {
                android.content.Intent intent = new android.content.Intent(
                    android.provider.Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION,
                    android.net.Uri.parse("package:" + getContext().getPackageName())
                );
                intent.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(intent);
            } catch (Exception e) {
                android.content.Intent fallback = new android.content.Intent(
                    android.provider.Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION
                );
                fallback.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(fallback);
            }
            JSObject res = new JSObject();
            res.put("granted", false);
            res.put("openedSettings", true);
            call.resolve(res);
            return;
        }
        JSObject res = new JSObject();
        res.put("granted", true);
        call.resolve(res);
    }

    public static boolean ensureRetroGamesFolder(Context ctx) {
        String guide = "Crazy Games — Retro Arcade Folder (Bring Your Own Legal ROMs)\n"
            + "=============================================================\n"
            + "Ilagay dito ang iyong legally owned / homebrew ROMs o PSP ISOs!\n\n"
            + "Supported extensions (auto-detected):\n"
            + "  .iso / .cso / .pbp -> PSP / Console Disc (launches in PPSSPP)\n"
            + "  .nes               -> NES\n"
            + "  .sfc / .smc        -> SNES\n"
            + "  .gb / .gbc / .gba  -> Game Boy / GBA\n"
            + "  .md / .gen         -> Sega Genesis\n"
            + "  .sms / .gg         -> Master System / Game Gear\n"
            + "  .zip               -> Arcade / Neo Geo (FBNeo)\n\n"
            + "Folder location: Downloads/retro games\n";

        java.io.File downloads = android.os.Environment.getExternalStoragePublicDirectory(
            android.os.Environment.DIRECTORY_DOWNLOADS
        );
        java.io.File retroDir = new java.io.File(downloads, "retro games");
        java.io.File readmeFile = new java.io.File(retroDir, "PUT_YOUR_ROMS_HERE.txt");
        if (retroDir.exists() && readmeFile.exists()) {
            return true;
        }

        // Android 10+ (API 29+): MediaStore creates Download/retro games cleanly with ZERO permissions!
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            try {
                android.content.ContentResolver resolver = ctx.getContentResolver();
                android.net.Uri collection = android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI;
                String relPath = android.os.Environment.DIRECTORY_DOWNLOADS + "/retro games/";
                String selection = android.provider.MediaStore.MediaColumns.DISPLAY_NAME + "=? AND "
                    + android.provider.MediaStore.MediaColumns.RELATIVE_PATH + " LIKE ?";
                String[] selArgs = new String[] { "PUT_YOUR_ROMS_HERE.txt", android.os.Environment.DIRECTORY_DOWNLOADS + "/retro games%" };
                try (android.database.Cursor cursor = resolver.query(
                        collection,
                        new String[] { android.provider.MediaStore.MediaColumns._ID },
                        selection,
                        selArgs,
                        null
                )) {
                    if (cursor != null && cursor.moveToFirst()) {
                        return true;
                    }
                }

                android.content.ContentValues values = new android.content.ContentValues();
                values.put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME, "PUT_YOUR_ROMS_HERE.txt");
                values.put(android.provider.MediaStore.MediaColumns.MIME_TYPE, "text/plain");
                values.put(android.provider.MediaStore.MediaColumns.RELATIVE_PATH, relPath);
                values.put(android.provider.MediaStore.MediaColumns.IS_PENDING, 1);

                android.net.Uri itemUri = resolver.insert(collection, values);
                if (itemUri != null) {
                    try (OutputStream os = resolver.openOutputStream(itemUri)) {
                        if (os != null) {
                            os.write(guide.getBytes(StandardCharsets.UTF_8));
                        }
                    }
                    values.clear();
                    values.put(android.provider.MediaStore.MediaColumns.IS_PENDING, 0);
                    resolver.update(itemUri, values, null, null);
                    return true;
                }
            } catch (Exception ignored) {
                // Fall through to legacy File API fallback
            }
        }

        // Legacy fallback (Android 9 and below, or when All Files Access is granted)
        try {
            if (!retroDir.exists()) retroDir.mkdirs();
            if (retroDir.exists() && !readmeFile.exists()) {
                try (java.io.FileOutputStream fos = new java.io.FileOutputStream(readmeFile)) {
                    fos.write(guide.getBytes(StandardCharsets.UTF_8));
                }
            }
            return retroDir.exists();
        } catch (Exception ignored) {
            return false;
        }
    }

    @PluginMethod
    public void ensureRetroFolder(PluginCall call) {
        boolean ready = ensureRetroGamesFolder(getContext());
        JSObject res = new JSObject();
        res.put("ok", ready);
        res.put("androidDir", "Downloads/retro games");
        call.resolve(res);
    }

    @PluginMethod
    public void listRetroRoms(PluginCall call) {
        // Scans Android Download/retro games folder for user-provided legal ROMs & PSP ISOs
        boolean needsStorage = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
            && !android.os.Environment.isExternalStorageManager();
        ensureRetroGamesFolder(getContext());
        java.io.File downloads = android.os.Environment.getExternalStoragePublicDirectory(
            android.os.Environment.DIRECTORY_DOWNLOADS
        );
        java.io.File retroDir = new java.io.File(downloads, "retro games");
        if (!retroDir.exists() && !needsStorage) {
            retroDir.mkdirs();
        }
        com.getcapacitor.JSArray arr = new com.getcapacitor.JSArray();
        java.io.File[] files = retroDir.listFiles();
        Set<String> ignored = new HashSet<>();
        Collections.addAll(ignored, "readme.md", "changelog.md", "license.md", "contributing.md");

        if (files != null) {
            for (java.io.File f : files) {
                if (!f.isFile()) continue;
                String name = f.getName();
                String lower = name.toLowerCase();
                if (ignored.contains(lower)) continue;

                String sys = null;
                String core = null;
                String badgeColor = "#64748b";
                boolean unsupported = false;
                long sizeBytes = f.length();

                if (lower.endsWith(".iso") || lower.endsWith(".cso") || lower.endsWith(".pbp")) {
                    sys = "PSP / Disc"; core = "disc"; badgeColor = "#8b5cf6"; unsupported = true;
                } else if (lower.endsWith(".nes")) {
                    sys = "NES"; core = "nes"; badgeColor = "#ef4444";
                } else if (lower.endsWith(".sfc") || lower.endsWith(".smc")) {
                    sys = "SNES"; core = "snes"; badgeColor = "#a855f7";
                } else if (lower.endsWith(".gba")) {
                    sys = "GBA"; core = "gba"; badgeColor = "#6366f1";
                } else if (lower.endsWith(".gb")) {
                    sys = "Game Boy"; core = "gb"; badgeColor = "#84cc16";
                } else if (lower.endsWith(".gbc")) {
                    sys = "Game Boy Color"; core = "gbc"; badgeColor = "#10b981";
                } else if (lower.endsWith(".md") || lower.endsWith(".gen")) {
                    sys = "Genesis"; core = "segaMD"; badgeColor = "#3b82f6";
                } else if (lower.endsWith(".zip")) {
                    if (sizeBytes > 150L * 1024L * 1024L) {
                        sys = "Disc Archive"; core = "disc"; badgeColor = "#8b5cf6"; unsupported = true;
                    } else {
                        sys = "Arcade / NeoGeo"; core = "fbneo"; badgeColor = "#f59e0b";
                    }
                }

                if (sys != null) {
                    String sizeLabel = sizeBytes >= 1024L * 1024L
                        ? String.format(java.util.Locale.US, "%.1f MB", sizeBytes / (1024.0 * 1024.0))
                        : String.format(java.util.Locale.US, "%.0f KB", sizeBytes / 1024.0);
                    JSObject item = new JSObject();
                    item.put("id", name);
                    item.put("fileName", name);
                    item.put("title", name.replaceFirst("\\.[^.]+$", "").replace('_', ' '));
                    item.put("system", sys);
                    item.put("core", core);
                    item.put("badgeColor", badgeColor);
                    item.put("sizeBytes", sizeBytes);
                    item.put("sizeLabel", sizeLabel);
                    item.put("unsupportedInBrowser", unsupported);
                    item.put("romUrl", "");
                    arr.put(item);
                }
            }
        }
        JSObject res = new JSObject();
        res.put("dir", retroDir.getAbsolutePath());
        res.put("androidDir", "Downloads/retro games");
        res.put("needsStoragePermission", needsStorage);
        res.put("roms", arr);
        call.resolve(res);
    }

    @PluginMethod
    public void startEmbeddedHost(PluginCall call) {
        int port = call.getInt("port", 8088);
        try {
            if (embeddedHttpServer == null) {
                embeddedHttpServer = new EmbeddedHttpHostServer(getContext(), port, new EmbeddedHttpHostServer.PacketListener() {
                    @Override
                    public void onPacket(String peerId, String jsonData) {
                        emitPacket(jsonData, "wifi_lan_host", peerId);
                    }

                    @Override
                    public void onDisconnect(String peerId) {
                        emitStatus("wifi_lan_host", "peer_disconnected", peerId);
                    }
                });
            }
            String url = embeddedHttpServer.start();
            JSArray lanUrlsArr = new JSArray();
            for (String[] entry : embeddedHttpServer.getLocalIpEntries()) {
                JSObject item = new JSObject();
                item.put("ip", entry[0]);
                item.put("url", "http://" + entry[0] + ":" + port);
                item.put("iface", entry[1]);
                item.put("kind", entry[2]);
                lanUrlsArr.put(item);
            }
            JSObject res = new JSObject();
            res.put("ok", true);
            res.put("url", url);
            res.put("ip", embeddedHttpServer.getLocalIpAddress());
            res.put("port", port);
            res.put("lanUrls", lanUrlsArr);
            call.resolve(res);
        } catch (Exception e) {
            call.reject("Could not start embedded host: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void getLanInfo(PluginCall call) {
        int port = call.getInt("port", 8088);
        JSArray lanUrlsArr = new JSArray();
        for (String[] entry : EmbeddedHttpHostServer.collectLocalIpEntries()) {
            JSObject item = new JSObject();
            item.put("ip", entry[0]);
            item.put("url", "http://" + entry[0] + ":" + port);
            item.put("iface", entry[1]);
            item.put("kind", entry[2]);
            lanUrlsArr.put(item);
        }
        JSObject res = new JSObject();
        res.put("ok", true);
        res.put("port", port);
        res.put("lanUrls", lanUrlsArr);
        call.resolve(res);
    }

    @PluginMethod
    public void stopEmbeddedHost(PluginCall call) {
        udpBeaconRunning = false;
        hostMetaJson = null;
        if (embeddedHttpServer != null) {
            embeddedHttpServer.setHostMetaJson(null);
            embeddedHttpServer.stop();
        }
        call.resolve();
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
                    btSocketByPeer.put(deviceAddress, socket);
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
                            btSocketByPeer.put(addr, socket);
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
            btSocketByPeer.clear();
        }
        call.resolve();
    }

    @PluginMethod
    public void sendPayload(PluginCall call) {
        String mode = call.getString("mode", "nearby");
        String data = call.getString("data", "{}");
        String peerId = call.getString("peerId", null);

        if ("wifi_lan_host".equalsIgnoreCase(mode)) {
            if (embeddedHttpServer != null) {
                embeddedHttpServer.enqueueForPeer(peerId, data);
            }
            call.resolve();
            return;
        }

        if ("bluetooth".equalsIgnoreCase(mode)) {
            byte[] framed = (data + "\n").getBytes(StandardCharsets.UTF_8);
            executor.execute(() -> {
                if (peerId != null && !peerId.isEmpty()) {
                    BluetoothSocket target = btSocketByPeer.get(peerId);
                    if (target != null) {
                        try {
                            OutputStream os = target.getOutputStream();
                            os.write(framed);
                            os.flush();
                        } catch (Exception ignored) {
                        }
                    }
                    return;
                }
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
        if (peerId != null && !peerId.isEmpty()) {
            if (!connectedEndpoints.contains(peerId)) {
                call.reject("Target Nearby peer is not connected.");
                return;
            }
            targets = Collections.singletonList(peerId);
        } else {
            synchronized (connectedEndpoints) {
                targets = new ArrayList<>(connectedEndpoints);
            }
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
            btSocketByPeer.remove(peerId);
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
        udpBeaconRunning = false;
        udpScanning = false;
        releaseMulticastLock();
        if (udpListenSocket != null) {
            try { udpListenSocket.close(); } catch (Exception ignored) {}
        }
        if (embeddedHttpServer != null) {
            embeddedHttpServer.stop();
        }
        executor.shutdownNow();
        super.handleOnDestroy();
    }
}
