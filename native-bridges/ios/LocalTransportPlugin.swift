import Foundation
import Capacitor

/**
 * iOS Native Transport Plugin Skeleton (Capacitor + Swift).
 *
 * Wire Apple frameworks here when compiling in Xcode on macOS:
 * - Nearby equivalent: `MultipeerConnectivity` (MCNearbyServiceAdvertiser / Browser)
 * - Bluetooth cross-OS: `CoreBluetooth` (CBPeripheralManager / CBCentralManager GATT)
 * - Wi-Fi Auto-Discovery: `Network.framework` Bonjour (`_boardgamehub._tcp.`)
 *
 * Note: For Android <-> iOS offline play without Wi-Fi/Hotspot, use BLE GATT (CoreBluetooth).
 * MultipeerConnectivity is iOS <-> iOS only.
 */
@objc(LocalTransportPlugin)
public class LocalTransportPlugin: CAPPlugin {

    @objc func startNearby(_ call: CAPPluginCall) {
        // TODO: Initialize MCSession + MCNearbyServiceAdvertiser/Browser
        call.reject("MultipeerConnectivity plugin requires macOS/Xcode build.")
    }

    @objc func stopNearby(_ call: CAPPluginCall) {
        // TODO: Stop advertiser/browser and disconnect session
        call.resolve()
    }

    @objc func startBluetooth(_ call: CAPPluginCall) {
        let uuid = call.getString("serviceUuid") ?? "8d6b4f20-4f7e-4b3a-9c52-1a2b3c4d5e6f"
        // TODO: Start CBPeripheralManager (host) or CBCentralManager scan (client) for service UUID
        call.reject("CoreBluetooth GATT plugin requires macOS/Xcode build (uuid=\(uuid)).")
    }

    @objc func stopBluetooth(_ call: CAPPluginCall) {
        // TODO: Stop advertising/scanning & cancel connections
        call.resolve()
    }

    @objc func sendPayload(_ call: CAPPluginCall) {
        let mode = call.getString("mode") ?? "nearby"
        let data = call.getString("data") ?? "{}"
        call.reject("sendPayload not yet wired for mode=\(mode) (\(data.count) bytes).")
    }

    private func emitPacket(_ json: String) {
        notifyListeners("packet", ["data": json])
    }
}
