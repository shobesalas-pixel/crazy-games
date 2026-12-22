package com.localplay.boardgamehub

import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

/**
 * Android Native Transport Plugin Skeleton (Capacitor + Kotlin).
 *
 * Wire the actual SDK calls here when packaging the APK in Android Studio:
 * - Nearby Connections: `com.google.android.gms:play-services-nearby` (Strategy.P2P_STAR)
 * - Bluetooth Classic / BLE: `BluetoothAdapter`, `BluetoothServerSocket` / `BluetoothGattServer`
 * - Wi-Fi Auto-Discovery: `NsdManager` (`_boardgamehub._tcp.`)
 *
 * All three emit the exact same `packet` event containing a JSON string matching `shared/protocol.js`.
 */
@CapacitorPlugin(name = "LocalTransport")
class LocalTransportPlugin : Plugin() {

    @PluginMethod
    fun startNearby(call: PluginCall) {
        val serviceId = call.getString("serviceId") ?: "com.localplay.boardgamehub"
        // TODO: Initialize Nearby.getConnectionsClient(context)
        // Host calls startAdvertising(name, serviceId, connectionLifecycleCallback, Strategy.P2P_STAR)
        // Client calls startDiscovery(serviceId, endpointDiscoveryCallback, Strategy.P2P_STAR)
        // On Payload.BYTES received -> emitPacket(jsonString)
        call.reject("Nearby Connections implementation pending Google Play Services setup (serviceId=$serviceId).")
    }

    @PluginMethod
    fun stopNearby(call: PluginCall) {
        // TODO: Nearby.getConnectionsClient(context).stopAllEndpoints()
        call.resolve()
    }

    @PluginMethod
    fun startBluetooth(call: PluginCall) {
        val uuid = call.getString("serviceUuid") ?: "8d6b4f20-4f7e-4b3a-9c52-1a2b3c4d5e6f"
        // TODO: Request BLUETOOTH_SCAN / BLUETOOTH_ADVERTISE / BLUETOOTH_CONNECT (Android 12+)
        // Use BLE GATT for Android <-> iOS compatibility, or RFCOMM for Android <-> Android.
        call.reject("Bluetooth implementation pending runtime permissions & GATT setup (uuid=$uuid).")
    }

    @PluginMethod
    fun stopBluetooth(call: PluginCall) {
        // TODO: Close GATT server / RFCOMM sockets
        call.resolve()
    }

    @PluginMethod
    fun sendPayload(call: PluginCall) {
        val mode = call.getString("mode") ?: "nearby"
        val data = call.getString("data") ?: "{}"
        // TODO: Route bytes to active Nearby endpoint or Bluetooth socket/characteristic
        call.reject("sendPayload not yet wired for mode=$mode (${data.length} bytes).")
    }

    private fun emitPacket(json: String) {
        val ret = JSObject().apply { put("data", json) }
        notifyListeners("packet", ret)
    }
}
