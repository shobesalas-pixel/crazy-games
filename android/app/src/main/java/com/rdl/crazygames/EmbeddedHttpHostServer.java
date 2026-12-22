package com.rdl.crazygames;

import android.content.Context;
import android.content.res.AssetManager;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Embedded Zero-Dependency Android Wi-Fi / Hotspot LAN Multiplayer Host Server.
 * Serves the full Crazy Games web app (for iPhones/browsers scanning the QR!)
 * AND exposes CORS-enabled JSON endpoints (/api/info, /api/lan/connect, /send, /poll, /disconnect)
 * bridged straight to the host phone's JS EmbeddedP2PHost!
 */
public class EmbeddedHttpHostServer {
    public interface PacketListener {
        void onPacket(String peerId, String jsonData);
        void onDisconnect(String peerId);
    }

    private final Context context;
    private final int port;
    private final PacketListener listener;
    private volatile boolean running = false;
    private volatile String hostMetaJson = null;
    private ServerSocket serverSocket;
    private final ExecutorService pool = Executors.newCachedThreadPool();
    private final Map<String, ConcurrentLinkedQueue<String>> queues = new ConcurrentHashMap<>();

    public void setHostMetaJson(String json) {
        this.hostMetaJson = json;
    }

    public EmbeddedHttpHostServer(Context context, int port, PacketListener listener) {
        this.context = context;
        this.port = port;
        this.listener = listener;
    }

    public static List<String[]> collectLocalIpEntries() {
        List<String[]> hotspot = new ArrayList<>();
        List<String[]> wifi = new ArrayList<>();
        List<String[]> other = new ArrayList<>();
        try {
            for (NetworkInterface nif : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!nif.isUp() || nif.isLoopback()) continue;
                String name = nif.getName() != null ? nif.getName().toLowerCase() : "";
                if (name.startsWith("rmnet") || name.startsWith("ccmni") || name.startsWith("tun")
                        || name.startsWith("tap") || name.startsWith("ppp") || name.startsWith("dummy")
                        || name.contains("v4-rmnet")) {
                    continue;
                }
                for (InetAddress addr : Collections.list(nif.getInetAddresses())) {
                    if (!(addr instanceof Inet4Address) || addr.isLoopbackAddress()) continue;
                    String ip = addr.getHostAddress();
                    if (ip == null || ip.isEmpty()) continue;
                    boolean isHotspot = name.startsWith("ap") || name.contains("swlan") || name.contains("softap")
                            || name.contains("wlan1") || name.contains("tether")
                            || ip.startsWith("192.168.43.") || ip.startsWith("192.168.49.");
                    boolean isWifi = !isHotspot && name.contains("wlan");
                    if (isHotspot) {
                        hotspot.add(new String[]{ip, "Hotspot (" + name + ")", "hotspot"});
                    } else if (isWifi) {
                        wifi.add(new String[]{ip, "Wi-Fi (" + name + ")", "wifi"});
                    } else {
                        other.add(new String[]{ip, "LAN (" + name + ")", "lan"});
                    }
                }
            }
        } catch (Exception ignored) {}
        List<String[]> result = new ArrayList<>();
        result.addAll(hotspot);
        result.addAll(wifi);
        result.addAll(other);
        if (result.isEmpty()) {
            result.add(new String[]{"127.0.0.1", "Local", "lan"});
        }
        return result;
    }

    public List<String[]> getLocalIpEntries() {
        return collectLocalIpEntries();
    }

    public String getLocalIpAddress() {
        List<String[]> entries = collectLocalIpEntries();
        return entries.get(0)[0];
    }

    public static String buildLanUrlsJson(int port) {
        List<String[]> entries = collectLocalIpEntries();
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < entries.size(); i++) {
            String[] e = entries.get(i);
            if (i > 0) sb.append(',');
            sb.append("{\"ip\":").append(jsonQuote(e[0]))
              .append(",\"url\":").append(jsonQuote("http://" + e[0] + ":" + port))
              .append(",\"iface\":").append(jsonQuote(e[1]))
              .append(",\"kind\":").append(jsonQuote(e[2]))
              .append('}');
        }
        sb.append(']');
        return sb.toString();
    }

    public synchronized String start() throws IOException {
        if (running) return "http://" + getLocalIpAddress() + ":" + port;
        serverSocket = new ServerSocket(port);
        running = true;
        pool.execute(() -> {
            while (running) {
                try {
                    Socket client = serverSocket.accept();
                    pool.execute(() -> handleClient(client));
                } catch (IOException ignored) {
                    break;
                }
            }
        });
        return "http://" + getLocalIpAddress() + ":" + port;
    }

    public synchronized void stop() {
        running = false;
        queues.clear();
        try {
            if (serverSocket != null) serverSocket.close();
        } catch (IOException ignored) {}
        serverSocket = null;
    }

    public void enqueueForPeer(String peerId, String jsonData) {
        if (peerId == null || peerId.isEmpty()) {
            for (ConcurrentLinkedQueue<String> q : queues.values()) {
                q.add(jsonData);
            }
            return;
        }
        ConcurrentLinkedQueue<String> q = queues.get(peerId);
        if (q != null) q.add(jsonData);
    }

    private void handleClient(Socket socket) {
        try {
            socket.setSoTimeout(10000);
            InputStream rawIn = socket.getInputStream();
            OutputStream out = socket.getOutputStream();

            // Read HTTP headers byte-by-byte to avoid BufferedReader swallowing POST body bytes
            ByteArrayOutputStream hdrBuf = new ByteArrayOutputStream();
            int prev = -1;
            int cur;
            int state = 0;
            while ((cur = rawIn.read()) != -1) {
                hdrBuf.write(cur);
                if (state == 0 && cur == '\r') state = 1;
                else if (state == 1 && cur == '\n') state = 2;
                else if (state == 2 && cur == '\r') state = 3;
                else if (state == 3 && cur == '\n') break;
                else state = (cur == '\r') ? 1 : 0;
                if (hdrBuf.size() > 16384) return;
                prev = cur;
            }
            String headerText = hdrBuf.toString(StandardCharsets.UTF_8.name());
            String[] lines = headerText.split("\r\n");
            if (lines.length == 0 || lines[0].isEmpty()) return;

            String[] reqParts = lines[0].split(" ");
            String method = reqParts[0].toUpperCase();
            String fullTarget = reqParts.length > 1 ? reqParts[1] : "/";
            int qIdx = fullTarget.indexOf('?');
            String path = qIdx >= 0 ? fullTarget.substring(0, qIdx) : fullTarget;
            String query = qIdx >= 0 ? fullTarget.substring(qIdx + 1) : "";

            int contentLength = 0;
            for (int i = 1; i < lines.length; i++) {
                String lower = lines[i].toLowerCase();
                if (lower.startsWith("content-length:")) {
                    try {
                        contentLength = Integer.parseInt(lines[i].substring(15).trim());
                    } catch (NumberFormatException ignored) {}
                }
            }

            String bodyStr = "";
            if (contentLength > 0 && contentLength < 1024 * 1024) {
                byte[] bodyBytes = new byte[contentLength];
                int read = 0;
                while (read < contentLength) {
                    int n = rawIn.read(bodyBytes, read, contentLength - read);
                    if (n == -1) break;
                    read += n;
                }
                bodyStr = new String(bodyBytes, 0, read, StandardCharsets.UTF_8);
            }

            if ("OPTIONS".equals(method)) {
                sendResponse(out, "204 No Content", "text/plain", new byte[0]);
                return;
            }

            // API Endpoints
            if ("/api/info".equals(path)) {
                String meta = hostMetaJson;
                String json = "{\"app\":\"crazygames\",\"lanUrls\":" + buildLanUrlsJson(port)
                    + (meta != null && !meta.isEmpty() ? ",\"hostMeta\":" + meta : "")
                    + "}";
                sendJson(out, "200 OK", json);
                return;
            }

            if ("/api/lan/connect".equals(path) && "POST".equals(method)) {
                String cid = "lan_" + UUID.randomUUID().toString().replace("-", "").substring(0, 8);
                queues.put(cid, new ConcurrentLinkedQueue<>());
                sendJson(out, "200 OK", "{\"clientId\":\"" + cid + "\"}");
                return;
            }

            if ("/api/lan/poll".equals(path) && "GET".equals(method)) {
                String cid = getQueryParam(query, "clientId");
                ConcurrentLinkedQueue<String> q = cid != null ? queues.get(cid) : null;
                List<String> items = new ArrayList<>();
                if (q != null) {
                    String m;
                    while ((m = q.poll()) != null) items.add(m);
                }
                StringBuilder sb = new StringBuilder("{\"messages\":[");
                for (int i = 0; i < items.size(); i++) {
                    if (i > 0) sb.append(',');
                    sb.append(jsonQuote(items.get(i)));
                }
                sb.append("]}");
                sendJson(out, "200 OK", sb.toString());
                return;
            }

            if ("/api/lan/send".equals(path) && "POST".equals(method)) {
                org.json.JSONObject obj = new org.json.JSONObject(bodyStr);
                String cid = obj.optString("clientId", "");
                org.json.JSONObject msgObj = obj.optJSONObject("msg");
                if (!cid.isEmpty() && msgObj != null && listener != null) {
                    listener.onPacket(cid, msgObj.toString());
                }
                sendJson(out, "200 OK", "{\"ok\":true}");
                return;
            }

            if ("/api/lan/disconnect".equals(path) && "POST".equals(method)) {
                try {
                    org.json.JSONObject obj = new org.json.JSONObject(bodyStr);
                    String cid = obj.optString("clientId", "");
                    if (!cid.isEmpty()) {
                        queues.remove(cid);
                        if (listener != null) listener.onDisconnect(cid);
                    }
                } catch (Exception ignored) {}
                sendJson(out, "200 OK", "{\"ok\":true}");
                return;
            }

            // Static Web App Assets (for iPhones/browsers scanning QR code!)
            if ("/".equals(path)) path = "/index.html";
            if (path.contains("..")) {
                sendResponse(out, "403 Forbidden", "text/plain", "Forbidden".getBytes(StandardCharsets.UTF_8));
                return;
            }
            AssetManager am = context.getAssets();
            try (InputStream is = am.open("public" + path)) {
                byte[] body = readAll(is);
                sendResponse(out, "200 OK", guessMime(path), body);
            } catch (IOException e) {
                try (InputStream is = am.open("public/index.html")) {
                    byte[] body = readAll(is);
                    sendResponse(out, "200 OK", "text/html; charset=utf-8", body);
                } catch (IOException e2) {
                    sendResponse(out, "404 Not Found", "text/plain", "Not Found".getBytes(StandardCharsets.UTF_8));
                }
            }
        } catch (Exception ignored) {
        } finally {
            try { socket.close(); } catch (IOException ignored) {}
        }
    }

    private String getQueryParam(String query, String key) {
        if (query == null || query.isEmpty()) return null;
        for (String pair : query.split("&")) {
            int eq = pair.indexOf('=');
            if (eq > 0 && pair.substring(0, eq).equals(key)) {
                try {
                    return URLDecoder.decode(pair.substring(eq + 1), StandardCharsets.UTF_8.name());
                } catch (Exception e) {
                    return pair.substring(eq + 1);
                }
            }
        }
        return null;
    }

    private static String jsonQuote(String s) {
        return org.json.JSONObject.quote(s);
    }

    private void sendJson(OutputStream out, String status, String json) throws IOException {
        sendResponse(out, status, "application/json; charset=utf-8", json.getBytes(StandardCharsets.UTF_8));
    }

    private void sendResponse(OutputStream out, String status, String contentType, byte[] body) throws IOException {
        String headers = "HTTP/1.1 " + status + "\r\n"
            + "Content-Type: " + contentType + "\r\n"
            + "Content-Length: " + body.length + "\r\n"
            + "Access-Control-Allow-Origin: *\r\n"
            + "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n"
            + "Access-Control-Allow-Headers: Content-Type\r\n"
            + "Cache-Control: no-store\r\n"
            + "Connection: close\r\n\r\n";
        out.write(headers.getBytes(StandardCharsets.UTF_8));
        if (body.length > 0) out.write(body);
        out.flush();
    }

    private byte[] readAll(InputStream is) throws IOException {
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        byte[] buf = new byte[4096];
        int n;
        while ((n = is.read(buf)) != -1) bos.write(buf, 0, n);
        return bos.toByteArray();
    }

    private String guessMime(String path) {
        if (path.endsWith(".html")) return "text/html; charset=utf-8";
        if (path.endsWith(".js")) return "application/javascript; charset=utf-8";
        if (path.endsWith(".css")) return "text/css; charset=utf-8";
        if (path.endsWith(".json")) return "application/json; charset=utf-8";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".jpg") || path.endsWith(".jpeg")) return "image/jpeg";
        return "application/octet-stream";
    }
}
