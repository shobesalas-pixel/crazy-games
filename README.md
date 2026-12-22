# Crazy Games 👑 — Local Multiplayer Hub
**Developer: R.D.L 👑**

Isang **all-in-one offline / local multiplayer board & card game app** para sa **Android, iOS, at Web** na may:
- **Live Accent Color Theme Picker** (**Gold, Emerald, Cyber, Crimson**) — live na nagpapalit ng glow ng `Developer: R.D.L 👑`!
- **5 Playable Games** na may auto-detected engine profiles (`2d-board` & `card-table`)
- **4 Connection Options** (Wi-Fi/Hotspot LAN, Pass & Play, Nearby Connections, Bluetooth)
- **Capacitor Android Wrapper** na may wired native **`LocalTransportPlugin.java`** (Google Nearby Connections + Bluetooth RFCOMM)
- **GitHub Actions CI** (`.github/workflows/build-apk.yml`) para sa automatic downloadable `.apk` builds!

---

## Games Included
1. **Snake & Ladder (Ahas at Hagdanan)** — 2–6 players (`2d-board`), exact-100 bounce, bonus turn sa 6.
2. **Chess (Ahedres)** — 2 players (`2d-board`), full legal moves, check/checkmate/stalemate, castling, en passant, promotion.
3. **Dama / Checkers (Pinoy Dama)** — 2 players (`2d-board`), mandatory capture, multi-jump chains, backward capture, flying Dama kings!
4. **Pusoy Dos (Big Two PH)** — 2–4 players (`card-table`), `3♣` low → `2♠` high, singles/pairs/triples/5-card poker hands, server-side **private hand filtering**, pass-and-play privacy curtain!
5. **Tic-Tac-Toe (Tres en Raya)** — 2 players (`2d-board`), persistent scoreboard & starter swap.
6. **3D Dice Arena** — Optional future `3d-scene` slot (Unity/Godot).

---

## Run Locally (Wi-Fi / Hotspot LAN)
```bash
npm start
```
Open the printed `http://<LAN-IP>:3000` URL on 2+ Android or iOS phones on the same Wi-Fi/Hotspot!

### Run Tests
```bash
npm test
```

## Build Android APK (via GitHub Actions or Android Studio)
- **GitHub Actions (Automatic):** Every push to `main` builds `android/app/build/outputs/apk/debug/app-debug.apk` and uploads it as artifact **`CrazyGames-debug-apk`**!
- **Local Android Studio:**
  ```bash
  npx cap sync android
  npx cap open android
  ```
