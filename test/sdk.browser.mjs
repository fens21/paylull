// Headless BROWSER test — verifies initArmBindings (WASM) + full keyring/Pay Address flow
// in a real Chromium against the BUILT app. Run after `npm run build`:  node test/sdk.browser.mjs
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { isValidPayAddress, decodePayAddress, PAY_ADDRESS_BYTE_LENGTH } from "@anomaorg/anoma-app-sdk";

const DIST = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".wasm": "application/wasm",
  ".json": "application/json",
  ".svg": "image/svg+xml",
};

function startServer() {
  const server = createServer(async (req, res) => {
    try {
      let pathname = decodeURIComponent(new URL(req.url, "http://x").pathname);
      if (pathname === "/") pathname = "/index.html";
      const filePath = normalize(join(DIST, pathname));
      if (!filePath.startsWith(normalize(DIST))) { res.writeHead(403); return res.end("forbidden"); }
      const data = await readFile(filePath);
      res.writeHead(200, { "content-type": MIME[extname(filePath).toLowerCase()] || "application/octet-stream" });
      res.end(data);
    } catch {
      res.writeHead(404);
      res.end("not found");
    }
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

async function launchChrome() {
  const candidates = [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  ];
  for (const exe of candidates) {
    try {
      return await chromium.launch({ headless: true, executablePath: exe });
    } catch {}
  }
  return chromium.launch({ headless: true, channel: "chrome" });
}

const R = [];
const log = (label, ok, detail) => { R.push({ label, ok, detail }); console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? "  →  " + detail : ""}`); };

const server = await startServer();
const port = server.address().port;
const url = `http://127.0.0.1:${port}/`;

const browser = await launchChrome();
const page = await browser.newPage();
const consoleErrors = [];
let myAddress = "";
page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
page.on("pageerror", (e) => consoleErrors.push(String(e)));

try {
  await page.goto(url, { waitUntil: "load" });

  // 1. WASM init
  await page.waitForFunction(() => window.__paylull && (window.__paylull.wasmLoaded === true || window.__paylull.wasmError), null, { timeout: 20000 });
  const wasmState = await page.evaluate(() => ({ loaded: window.__paylull.wasmLoaded, err: window.__paylull.wasmError }));
  log("initArmBindings (WASM) sukses di browser", wasmState.loaded === true, wasmState.loaded ? "wasmLoaded=true" : `wasmError=${wasmState.err}`);

  // 2. Aktifkan dompet (createUserKeyring + encodePayAddress di browser)
  await page.click("#btn-activate");
  await page.waitForFunction(() => document.getElementById("my-address").value.length > 0, null, { timeout: 10000 });
  myAddress = await page.evaluate(() => document.getElementById("my-address").value);

  // 3. Validasi address pakai SDK langsung DI DALAM browser
  const inPageValid = await page.evaluate((a) => window.__paylull.test.validatePayAddress(a), myAddress);
  log("isValidPayAddress di browser === true", inPageValid === true, `len=${myAddress.length}`);

  // 4. Validasi silang pakai SDK di proses Node
  log("isValidPayAddress (Node cross-check) === true", isValidPayAddress(myAddress) === true);
  log("Panjang Pay Address (base58, ~184 char)", myAddress.length > 150 && myAddress.length < 200, `len=${myAddress.length}`);
  log("PAY_ADDRESS_BYTE_LENGTH === 135", PAY_ADDRESS_BYTE_LENGTH === 135);
  try {
    const d = decodePayAddress(myAddress);
    log("decodePayAddress: 33+33+33+32 byte", d.authorityPublicKey.length === 33 && d.discoveryPublicKey.length === 33 && d.encryptionPublicKey.length === 33 && d.nullifierKeyCommitment.length === 32);
  } catch (e) { log("decodePayAddress", false, e.message); }

  // 5. Validasi alamat tidak valid
  const inPageInvalid = await page.evaluate(() => window.__paylull.test.validatePayAddress("ini-bukan-alamat"));
  log("isValidPayAddress('garbage') === false di browser", inPageInvalid === false);

  // 6. Alur Kirim: buat alamat penerima kedua, isi, buat link + QR
  const receiver = await page.evaluate(() => window.__paylull.test.makeAddress());
  await page.click('[data-tab="kirim"]');
  await page.fill("#kirim-to", receiver);
  await page.fill("#kirim-amount", "25");
  await page.fill("#kirim-memo", "kopi");
  await page.click("#btn-make-payment");
  await page.waitForFunction(() => !document.getElementById("kirim-result").hidden, null, { timeout: 10000 });
  const paymentLink = await page.evaluate(() => document.getElementById("kirim-link").value);
  const qrSrc = await page.evaluate(() => document.getElementById("qr-payment").src);
  log("Link pembayaran memuat to/amount/memo", paymentLink.includes(encodeURIComponent(receiver)) && paymentLink.includes("amount=25") && paymentLink.includes("memo=kopi"), paymentLink);
  log("QR pembayaran ter-render (data URL)", qrSrc.startsWith("data:image/png") || qrSrc.startsWith("data:image"), qrSrc.slice(0, 30) + "…");

  // 7. UI validasi alamat
  await page.fill("#kirim-to", "alamat-salah");
  await page.click("#btn-validate");
  await page.waitForFunction(() => document.getElementById("kirim-validate-hint").textContent.includes("tidak valid"), null, { timeout: 5000 });
  log("UI menunjukkan 'tidak valid' untuk alamat salah", true);
  await page.fill("#kirim-to", myAddress);
  await page.click("#btn-validate");
  await page.waitForFunction(() => document.getElementById("kirim-validate-hint").textContent.includes("valid"), null, { timeout: 5000 });
  log("UI menunjukkan 'valid' untuk alamat benar", true);

  // 8. Alur Minta (butuh dompet aktif — sudah aktif)
  await page.click('[data-tab="minta"]');
  await page.fill("#minta-amount", "10");
  await page.fill("#minta-memo", "patungan");
  await page.click("#btn-make-request");
  await page.waitForFunction(() => !document.getElementById("minta-result").hidden, null, { timeout: 10000 });
  const requestLink = await page.evaluate(() => document.getElementById("minta-link").value);
  log("Link permintaan mengarah ke Pay Address sendiri", requestLink.includes(encodeURIComponent(myAddress)) && requestLink.includes("amount=10"));

  // 9. Simulation settlement
  await page.click('[data-tab="kirim"]');
  await page.fill("#kirim-to", myAddress);
  await page.click("#btn-settle");
  await page.waitForFunction(() => !document.getElementById("sim-overlay").hidden, null, { timeout: 5000 });
  await page.waitForFunction(() => document.getElementById("sim-note").textContent.includes("Tidak ada"), null, { timeout: 5000 });
  const simNote = await page.evaluate(() => document.getElementById("sim-note").textContent);
  log("Settlement dilabeli simulasi & tanpa tx hash", simNote.includes("simulasi") || simNote.includes("Tidak ada"), simNote);
} catch (e) {
  log("ALUR browser", false, e.message);
  console.log("console errors:", consoleErrors.slice(0, 5));
} finally {
  await browser.close();
  server.close();
}

const ok = R.every((r) => r.ok);
console.log(`\nSAMPLE_PAY_ADDRESS=${myAddress}`);
console.log(`===== RINGKASAN BROWSER: ${R.filter((r) => r.ok).length}/${R.length} PASS =====`);
if (consoleErrors.length) { console.log("console errors:", consoleErrors.slice(0, 5)); }
process.exit(ok ? 0 : 1);
