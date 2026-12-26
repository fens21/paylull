import QRCode from "qrcode";
import {
  initWasm,
  activateWallet,
  activateWalletFromPasskey,
  restoreKeyring,
  payAddressOf,
  validatePayAddress,
} from "./anoma.js";

const LS_KEY = "paylull.keyring.v1";

// ---------- Telegram ----------
const tg = window.Telegram?.WebApp;
let isTelegram = !!tg;
if (tg) {
  try {
    tg.ready();
    tg.expand();
  } catch {}
}

// ---------- Tema "Void" (auto-detect Telegram + toggle manual) ----------
const THEME_KEY = "paylull.theme.v1";

function luminance(hex) {
  const c = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
  const lin = (v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function detectTheme() {
  let saved;
  try { saved = localStorage.getItem(THEME_KEY); } catch {}
  if (saved === "dark" || saved === "light") return saved;

  // colorScheme/themeParams hanya valid kalau benar-benar di dalam Telegram
  // (initData non-empty). Di luar Telegram SDK masih ada tapi colorScheme default "light".
  if (tg?.initData) {
    const cs = tg.colorScheme;
    if (cs === "dark" || cs === "light") return cs;

    // Fallback: infer dari themeParams.bg_color (Telegram bisa kasih "system")
    const bg = tg.themeParams?.bg_color;
    if (bg && /^#[0-9a-f]{6}$/i.test(bg)) return luminance(bg) < 0.5 ? "dark" : "light";
  }

  return "dark"; // di luar Telegram → dark
}

function applyTheme(mode) {
  document.documentElement.dataset.theme = mode;
  const css = getComputedStyle(document.documentElement);
  const bg = (css.getPropertyValue("--bg") || "").trim() || (mode === "dark" ? "#0B0D14" : "#F6F7F9");

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", bg);

  if (tg) {
    try {
      if (tg.setHeaderColor) tg.setHeaderColor(bg);
      if (tg.setBackgroundColor) tg.setBackgroundColor(bg);
    } catch {}
  }

  const btn = $("theme-toggle");
  if (btn) btn.textContent = mode === "dark" ? "☀️" : "🌙";
}

// ---------- State ----------
let keyring = null;
let myAddress = null;

// ---------- Helpers ----------
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function setStatus(text, state = "loading") {
  $("status-text").textContent = text;
  $("status-dot").className = "dot " + state;
}

function haptic(kind) {
  try {
    if (tg?.HapticFeedback) tg.HapticFeedback.notificationOccurred(kind || "success");
  } catch {}
}

async function renderQR(img, text) {
  // QR wajib tetap gelap-di-atas-putih untuk kompatibilitas scanner (baca dari token CSS).
  const css = getComputedStyle(document.documentElement);
  const dark = (css.getPropertyValue("--qr-fg") || "").trim() || "#10131C";
  const light = (css.getPropertyValue("--qr-bg") || "").trim() || "#ffffff";
  const url = await QRCode.toDataURL(text, { width: 480, margin: 1, errorCorrectionLevel: "M", color: { dark, light } });
  img.src = url;
}

function appBaseUrl() {
  const u = new URL(window.location.href);
  u.search = "";
  u.hash = "";
  return u.href;
}

// ---------- Tabs ----------
function switchTab(name) {
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === name));
  document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("active", p.id === "panel-" + name));
}

$("tabs").addEventListener("click", (e) => {
  const btn = e.target.closest(".tab");
  if (btn) switchTab(btn.dataset.tab);
});

// ---------- 1. Aktifin ----------
function renderActivated() {
  myAddress = payAddressOf(keyring);
  $("aktifin-empty").hidden = true;
  $("aktifin-done").hidden = false;
  $("my-address").value = myAddress;
}

async function doActivate() {
  try {
    const w = activateWallet();
    keyring = w.keyring;
    localStorage.setItem(LS_KEY, JSON.stringify(w.keyringJson));
    renderActivated();
    setStatus("Dompet aktif · WASM siap", "ok");
    haptic("success");
  } catch (e) {
    alert("Gagal membuat keyring: " + e.message);
  }
}

async function doActivatePasskey() {
  if (!window.isSecureContext || !window.PublicKeyCredential) {
    alert("Passkey butuh koneksi aman (HTTPS/localhost) dan browser yang mendukung WebAuthn. Gunakan 'Aktifkan Dompet' biasa.");
    return;
  }
  try {
    const credential = await navigator.credentials.create({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rp: { name: "PayLull", id: window.location.hostname },
        user: { id: crypto.getRandomValues(new Uint8Array(16)), name: "paylull-user", displayName: "Pengguna PayLull" },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
        timeout: 60000,
        authenticatorSelection: { residentKey: "required", userVerification: "required" },
        extensions: { prf: {} },
      },
    });
    const w = activateWalletFromPasskey(credential);
    keyring = w.keyring;
    localStorage.setItem(LS_KEY, JSON.stringify(w.keyringJson));
    renderActivated();
    setStatus("Dompet aktif (passkey) · WASM siap", "ok");
    haptic("success");
  } catch (e) {
    alert("Passkey gagal (kemungkinan PRF tidak didukung oleh authenticator/browser): " + e.message);
  }
}

function doReset() {
  if (!confirm("Yakin reset dompet? Kunci akan hilang dari perangkat ini.")) return;
  localStorage.removeItem(LS_KEY);
  keyring = null;
  myAddress = null;
  $("aktifin-done").hidden = true;
  $("aktifin-empty").hidden = false;
  setStatus("Dompet belum aktif", "idle");
}

$("btn-activate").addEventListener("click", doActivate);
$("btn-passkey").addEventListener("click", doActivatePasskey);
$("btn-reset").addEventListener("click", doReset);

$("btn-copy-address").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(myAddress);
    haptic();
    $("btn-copy-address").textContent = "Tersalin ✓";
    setTimeout(() => ($("btn-copy-address").textContent = "Salin"), 1500);
  } catch {
    $("my-address").select();
    document.execCommand("copy");
  }
});

$("btn-show-qr-address").addEventListener("click", async () => {
  const holder = $("qr-address-holder");
  if (holder.hidden) {
    await renderQR($("qr-address"), myAddress);
    holder.hidden = false;
  } else {
    holder.hidden = true;
  }
});

// ---------- 2. Kirim ----------
function currentPaymentLink() {
  const to = $("kirim-to").value.trim();
  const amount = $("kirim-amount").value.trim();
  const memo = $("kirim-memo").value.trim();
  const u = new URL(appBaseUrl());
  u.searchParams.set("to", to);
  if (amount) u.searchParams.set("amount", amount);
  if (memo) u.searchParams.set("memo", memo);
  return u.href;
}

$("btn-validate").addEventListener("click", () => {
  const to = $("kirim-to").value.trim();
  const hint = $("kirim-validate-hint");
  if (validatePayAddress(to)) {
    hint.textContent = "✓ Pay Address valid (CRC32 + 135 byte cocok).";
    hint.className = "hint ok";
    haptic();
  } else {
    hint.textContent = "✗ Pay Address tidak valid.";
    hint.className = "hint bad";
    haptic("error");
  }
});

$("btn-make-payment").addEventListener("click", async () => {
  const to = $("kirim-to").value.trim();
  if (!validatePayAddress(to)) {
    alert("Pay Address tujuan tidak valid. Periksa lagi atau gunakan tombol Validasi.");
    return;
  }
  const link = currentPaymentLink();
  $("kirim-link").value = link;
  await renderQR($("qr-payment"), link);
  $("kirim-result").hidden = false;
  haptic();
});

// Scan QR (BONUS, native Telegram; bukan getUserMedia)
$("btn-scan").addEventListener("click", () => {
  if (!tg || !tg.showScanQrPopup) {
    alert("Scan QR hanya tersedia di dalam Telegram (butuh client yang mendukung showScanQrPopup). Tempel alamat secara manual.");
    return;
  }
  try {
    tg.showScanQrPopup({ text: "Scan QR Pay Address penerima" });
    tg.onEvent("qrTextReceived", ({ data }) => {
      try { tg.closeScanQrPopup(); } catch {}
      $("kirim-to").value = (data || "").trim();
      $("btn-validate").click();
    });
  } catch (e) {
    alert("Gagal membuka scan QR: " + e.message);
  }
});

// Settlement SIMULASI
$("btn-settle").addEventListener("click", () => {
  if (!validatePayAddress($("kirim-to").value.trim())) {
    alert("Isi Pay Address tujuan yang valid dulu sebelum simulasi settlement.");
    return;
  }
  const overlay = $("sim-overlay");
  overlay.hidden = false;
  const steps = [...$("sim-steps").querySelectorAll("li")];
  const labels = ["Mint (deposit) ke shielded pool", "Transfer (bayar) ke penerima", "Burn (unwrap)"];
  steps.forEach((li, i) => {
    li.innerHTML = `${i + 1} · ${labels[i]} — <em>menunggu…</em>`;
    li.classList.remove("done");
  });
  let i = 0;
  const tick = () => {
    if (i < steps.length) {
      steps[i].innerHTML = `${i + 1} · ${labels[i]} — <em>simulasi selesai ✓</em>`;
      steps[i].classList.add("done");
      i++;
      setTimeout(tick, 600);
    } else {
      $("sim-note").textContent = "Simulasi selesai. Tidak ada transaksi asli & tidak ada tx hash yang dibuat.";
    }
  };
  tick();
});

$("sim-close").addEventListener("click", () => {
  $("sim-overlay").hidden = true;
});

// ---------- 3. Minta ----------
$("btn-make-request").addEventListener("click", async () => {
  if (!keyring) {
    alert("Aktifkan dompet dulu di tab 'Aktifin' supaya punya Pay Address sendiri.");
    switchTab("aktifin");
    return;
  }
  const amount = $("minta-amount").value.trim();
  const memo = $("minta-memo").value.trim();
  const u = new URL(appBaseUrl());
  u.searchParams.set("to", myAddress);
  if (amount) u.searchParams.set("amount", amount);
  if (memo) u.searchParams.set("memo", memo);
  const link = u.href;
  $("minta-link").value = link;
  await renderQR($("qr-request"), link);
  $("minta-result").hidden = false;
  haptic();
});

// ---------- Deep-link: ?to=...&amount=...&memo=... ----------
function handleDeepLink() {
  const p = new URLSearchParams(window.location.search);
  const to = p.get("to");
  if (!to) return;
  $("kirim-to").value = to;
  if (p.get("amount")) $("kirim-amount").value = p.get("amount");
  if (p.get("memo")) $("kirim-memo").value = p.get("memo");
  switchTab("kirim");
  if (validatePayAddress(to)) $("btn-validate").click();
}

// ---------- Boot ----------
// Hook kecil untuk pengujian otomatis (tidak dipakai di alur normal).
window.__paylull = {
  wasmLoaded: false,
  wasmError: null,
  theme: { detect: detectTheme, apply: applyTheme },
  test: { validatePayAddress, makeAddress: () => activateWallet().payAddress },
};

(async function boot() {
  applyTheme(detectTheme());
  $("theme-toggle")?.addEventListener("click", () => {
    const cur = document.documentElement.dataset.theme === "light" ? "light" : "dark";
    const next = cur === "dark" ? "light" : "dark";
    try { localStorage.setItem(THEME_KEY, next); } catch {}
    applyTheme(next);
    haptic();
  });
  setStatus("Memuat WASM…", "loading");
  try {
    await initWasm();
    window.__paylull.wasmLoaded = true;
    setStatus("WASM siap", "ok");
  } catch (e) {
    window.__paylull.wasmError = String(e?.message || e);
    setStatus("Gagal memuat WASM", "bad");
    console.error("initArmBindings failed:", e);
    // Jangan hentikan app — keyring/address tetap bisa jalan (murni JS),
    // tapi tandai jelas bahwa WASM gagal.
  }

  // Restore keyring tersimpan
  const saved = localStorage.getItem(LS_KEY);
  const restored = restoreKeyring(saved);
  if (restored) {
    keyring = restored;
    renderActivated();
  } else {
    setStatus("Dompet belum aktif", "idle");
  }

  handleDeepLink();
  if (!isTelegram) {
    setStatus("Mode browser (bukan Telegram)", "idle");
  }
})();
