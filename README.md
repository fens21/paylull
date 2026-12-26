# PayLull 🔇

Telegram Mini App untuk **bayar privat** pakai **AnomaPay**. Static web app (tanpa server),
dibangun dengan **Vite + vanilla JS** dan SDK resmi [`@anomaorg/anoma-app-sdk@2.0.1`](https://www.npmjs.com/package/@anomaorg/anoma-app-sdk)
(WASM Rust).

Tiga langkah:

1. **Aktifin** — buat keyring kriptografi + dapatkan **Pay Address** AnomaPay.
2. **Kirim** — bayar ke Pay Address orang lain (divalidasi), buat link pembayaran + QR.
3. **Minta** — buat link permintaan + QR yang mengarah ke Pay Address Anda.

---

## ⚠️ REAL vs SIMULASI (baca dulu)

| Bagian | Status | Keterangan |
| --- | --- | --- |
| `initArmBindings()` (muat WASM) | ✅ **REAL** | WASM `arm-bindings` 536 KB dimuat dari SDK |
| `createUserKeyring()` | ✅ **REAL** | Derive authority/discovery/encryption/nullifier keys |
| `encodePayAddress()` / `decodePayAddress()` | ✅ **REAL** | Pay Address 135 byte, CRC32 |
| `isValidPayAddress()` | ✅ **REAL** | Validasi base58 + panjang + checksum |
| Keyring persistence (localStorage) | ✅ **REAL** | `toUserKeyringJson` / `fromUserKeyringJson` |
| **Settlement** (mint / transfer / burn) | ⚠️ **SIMULASI** | Butuh kredensial backend Heliax yang **tidak tersedia**. UI melabelinya jelas sebagai "SIMULASI" dan **tidak pernah membuat tx hash palsu**. |
| Passkey (WebAuthn PRF) | ⚠️ **BONUS** | Butuh secure context + hardware; lihat bawah |
| Scan QR | ⚠️ **BONUS** | Pakai `Telegram.WebApp.showScanQrPopup()` (native), bukan kamera webview |

---

## Catatan penting soal API SDK (berbeda dari spek awal)

- Fungsi init WASM sebenarnya bernama **`initArmBindings()`** (re-export dari
  `@anomaorg/arm-bindings`), **bukan** `initWasm()`. Kode ini membungkusnya di
  `src/anoma.js` sebagai `initWasm()` → memanggil `initArmBindings()`.
- **Pay Address di-encode pakai base58**, bukan base64url. 135 byte → string ± **184 karakter**,
  bukan 180. Ini perilaku nyata SDK v2.0.1 (`bs58.encode`), sudah diverifikasi dengan output nyata.

---

## Prasyarat

- Node.js ≥ 22 (diuji di v24.13.1)
- npm ≥ 11

## Jalankan lokal

```bash
npm install
npm run dev        # dev server (Vite)
```

Buka URL yang ditampilkan (biasanya `http://localhost:5173`).
Catatan: `vite.config.js` menambahkan `optimizeDeps.exclude: ["@anomaorg/arm-bindings"]`
(WAJIB untuk dev mode — kalau tidak, WASM gagal dimuat di dev karena pre-bundling
menggeser path `new URL(..., import.meta.url)`).

## Build produksi

```bash
npm run build      # hasil di dist/ (static, siap dihosting)
npm run preview    # pratinjau hasil build di http://localhost:4173
```

`vite build` meng-emit WASM sebagai asset (`dist/assets/index_bg-*.wasm`) secara otomatis.

## Pengujian (hasil nyata, bukan klaim)

```bash
npm run test:node      # 20/20 — keyring + Pay Address + validasi (headless Node)
npm run test:browser   # 13/13 — initArmBindings WASM + full flow (Chromium headless)
```

- `test/sdk.node.mjs` — verify `createUserKeyring`/`encodePayAddress`/`isValidPayAddress`/
  roundtrip/decode di Node (murni JS, tanpa WASM).
- `test/sdk.browser.mjs` — serve `dist/` + Chromium (pakai Chrome/Edge sistem, tanpa download),
  verify `initArmBindings()` memuat WASM sungguhan di browser, lalu generate Pay Address dan
  validasi silang dengan SDK di proses Node.

---

## Launch di Telegram (Mini App)

1. Buka **@BotFather**, buat bot: `/newbot`, isi nama & username.
2. Ambil **HTTPS URL** app Anda (harus HTTPS — HTTP polos hanya untuk test env).
3. Atur menu button agar membuka Mini App:

   ```
   /setmenubutton
   → pilih bot
   → kirim URL HTTPS app (mis. https://<username>.vercel.app)
   → kirim teks tombol, mis. "Buka PayLull"
   ```

4. Buka bot di Telegram → tombol menu → Mini App tampil.

> `https://telegram.org/js/telegram-web-app.js` sudah dimuat di `<head>` (lihat `index.html`).

## Deploy (static)

Hasil build `dist/` tidak butuh server. Tiga opsi:

- **Vercel** — `vercel --prod` (framework: Vite, build `npm run build`, output `dist`).
- **Netlify** — drag-and-drop folder `dist/`, atau `netlify deploy --dir=dist`.
- **GitHub Pages** — push ke repo, `npm run build`, publish folder `dist` (atau pakai Action).

`base: "./"` di `vite.config.js` membuat semua path asset relatif, sehingga aman dihosting
di sub-path mana pun (GH Pages project site, dsb.).

## Struktur

```
paylull/
├── index.html          # markup UI + telegram-web-app.js
├── vite.config.js      # base relatif + optimizeDeps.exclude arm-bindings
├── src/
│   ├── main.js         # logika UI 3 langkah + Telegram WebApp
│   ├── anoma.js        # wrapper tipis SDK (initWasm, keyring, address)
│   └── style.css
├── test/
│   ├── sdk.node.mjs    # uji headless Node
│   └── sdk.browser.mjs # uji headless browser
└── dist/               # hasil build (jangan commit)
```

## Limitasi yang diketahui

- **Settlement** mint/transfer/burn disimulasikan — perlu backend Heliax + kredensial
  (di luar cakupan build static ini). Tidak ada tx hash yang dibuat/dipalsukan.
- **Passkey** (`createUserKeyringFromPasskey`) butuh secure context (HTTPS/localhost),
  browser yang mendukung WebAuthn PRF, dan authenticator (hardware). Kalau gagal,
  selalu tersedia "Aktifkan Dompet" biasa (keyring lokal).
- **Scan QR** hanya tersedia di dalam Telegram (butuh client yang mendukung
  `showScanQrPopup`, Bot API ≥ 6.4). Di luar Telegram, tempel alamat manual.
- `initDataUnsafe` Telegram belum dipakai untuk identitas (tidak dibutuhkan untuk
  alur keyring/Pay Address ini).
