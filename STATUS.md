# STATUS — PayLull

> Status sesi per 26 Des 2026. Ditulis oleh Skipper.

## Ringkasan
Telegram Mini App buat bayar privat (shielded ERC20) di atas AnomaPay SDK.
Dibangun buat **BNB Chain Privacy Hackathon** — trek AnomaPay ("Onchain Privacy Made Easy").
Deadline submit: **15 Jan 2027 23:59 UTC**.

## Status saat ini
- ✅ Build selesai (Vite + vanilla JS, static, tanpa server)
- ✅ QA Private: **PASS**
- ⏳ Redeploy: pending — rename ke PayLull selesai, deploy ulang gated (review + approve user)
- ✅ Test: node **20/20**, browser **13/13**
- ✅ Nama final: **PayLull** — approved user.
- ✅ Bot Telegram: udah dibuat (user, via BotFather)
- ⏳ Deliverable hackathon: repo git (belum init), post X, video pitch — belum

## Teknis
- SDK: `@anomaorg/anoma-app-sdk@2.0.1`
- Node **>= 22** (Vercel build butuh ini — udah di-set `engines` di package.json)
- Init WASM: **`initArmBindings()`** (BUKAN `initWasm()` — docs misleading)
- Pay Address: **base58**, ~184 char (135 byte = 4 key + CRC32)
- Lokasi project: `C:\Users\Lenovo\projects\senyap` (nama folder fisik — rename folder out of scope)

## Real vs Simulated
- **REAL:** keyring + Pay Address + validasi (via SDK WASM)
- **SIMULATED:** settlement (mint/transfer/burn) — butuh kredensial Heliax (harus minta ke tim)

## Kanban / Todo
- [x] riset-nama (Kowalski) `t_2210ce05` — DONE tapi **DITOLAK user** (nama Indonesia ga disuka)
- [x] riset-nama-reset (Kowalski) `t_c8610f1e` — DONE: **PayLull** (bersih penuh), alt PayMute/PayMote
- [x] riset-tema (Kowalski) `t_b82c23e5` — DONE: Arah A "Void" (`#0B0D14` + ice-indigo `#6E8BFF` + mint `#2FD08C`)
- [x] visual-mockup (Rico) `t_5c6fc562` — DONE: 2 PNG (`visual/paylull-void-dark.png`, `-light.png`)
- [x] rename-app (Rico) `t_b0cb926b` — DONE, QA PASS (Private `t_7b9d8572`)
- [x] implement-tema (Rico) `t_ecb61d28` — DONE, QA PASS (Private `t_1eff15c1`)
- [x] off-sso (Rico) `t_4e72c4f3` — DONE: SSO off, URL paylull publik HTTP 200 (`paylull-fens21s-projects.vercel.app`)
- [x] Bot Telegram (user) — udah dibuat
- [~] hapus-alias + git-init-push (Rico) `t_5d657229` — hapus senyap-ashen + git init + push repo PayLull
- [ ] Post X + video pitch (deliverable)

## Keputusan pending
- [ ] Nama final: **PayLull** — APPROVED user ("Paylull bagus sih"). Tagline: "Pay. Vanish. Leave no trace."
- [ ] Tema final: **Arah A "Void"** — bg `#0B0D14`, accent `#6E8BFF`, success `#2FD08C`. Font Space Grotesk + Inter + JetBrains Mono.
      (tetap valid buat nama English apa pun; copy sukses: "Paid. Vanished. No trace.")

## Nama yang udah dicek (tabrakan)
- **TAKEN:** Veil/VeilPay, Vanish, Hush, Umbra, Ghost, Whisper, Wisp, Cloak,
  Shade, Dusk, Zephyr, Fade, Opaque, Evanesco, Senja, Bisik, Samar, Ishtar,
  Tornado, Railgun, Pudar, Sirna
- **BERSIH:** PayLull
