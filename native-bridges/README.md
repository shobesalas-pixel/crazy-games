# Native Transport Bridges (Android & iOS)

All game logic uses the same JSON message protocol (`public/shared/protocol.js`).
To add native offline transports beyond Wi-Fi/Hotspot WebSocket, wire these two files into a **Capacitor** (or **Flutter MethodChannel**) wrapper:

| Mode | Android API | iOS API | Cross-OS (Android ↔ iOS)? |
| :--- | :--- | :--- | :--- |
| **Wi-Fi / Hotspot** | Local HTTP/WS + `NsdManager` | Local HTTP/WS + Bonjour | **Yes** (works right now!) |
| **Nearby / Multipeer** | Google Nearby Connections (`P2P_STAR`) | `MultipeerConnectivity` | **No** (separate protocols per OS; use Wi-Fi or BLE for cross-OS) |
| **Bluetooth** | BLE GATT / Classic RFCOMM | `CoreBluetooth` (BLE GATT) | **Yes via BLE GATT** (not Classic SPP) |

### Required Manifest / Info.plist Permissions
- **Android 12+ (`AndroidManifest.xml`)**:
  - `INTERNET`, `ACCESS_NETWORK_STATE`, `ACCESS_WIFI_STATE`, `CHANGE_WIFI_STATE`
  - `BLUETOOTH_SCAN`, `BLUETOOTH_ADVERTISE`, `BLUETOOTH_CONNECT`
  - `NEARBY_WIFI_DEVICES` (Android 13+)
  - `ACCESS_FINE_LOCATION` (required for Nearby/BLE on Android 11 and below)
- **iOS (`Info.plist`)**:
  - `NSLocalNetworkUsageDescription`
  - `NSBonjourServices` (`_boardgamehub._tcp`)
  - `NSBluetoothAlwaysUsageDescription`
