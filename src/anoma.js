// Thin wrapper around @anomaorg/anoma-app-sdk for the PayLull app.
// Semua keyring + Pay Address + validasi di sini adalah REAL (SDK WASM/JS).
// Settlement (mint/transfer/burn) TIDAK ada di sini — itu SIMULASI di UI.

import {
  // NOTE: fungsi init SDK sebenarnya bernama `initArmBindings` (re-export dari
  // @anomaorg/arm-bindings). Task menyebutnya "initWasm()" — ini nama aslinya.
  initArmBindings,
  createUserKeyring,
  createUserKeyringFromPasskey,
  extractUserPublicKeys,
  encodePayAddress,
  decodePayAddress,
  isValidPayAddress,
  getPayAddressFromKeyring,
  toUserKeyringJson,
  fromUserKeyringJson,
  PAY_ADDRESS_BYTE_LENGTH,
} from "@anomaorg/anoma-app-sdk";

let wasmPromise = null;

/** Panggil SEKALI di awal. Memuat WASM arm-bindings (536 KB). */
export function initWasm() {
  if (!wasmPromise) {
    wasmPromise = initArmBindings();
  }
  return wasmPromise;
}

/** Buat keyring baru (random seed) dan return Pay Address-nya. */
export function activateWallet() {
  const keyring = createUserKeyring();
  return {
    keyring,
    payAddress: encodePayAddress(extractUserPublicKeys(keyring)),
    keyringJson: toUserKeyringJson(keyring),
  };
}

/** Buat keyring dari WebAuthn passkey (PRF extension). Bonus, butuh secure context + hardware. */
export function activateWalletFromPasskey(credential) {
  const keyring = createUserKeyringFromPasskey(credential, "paylull");
  return {
    keyring,
    payAddress: encodePayAddress(extractUserPublicKeys(keyring)),
    keyringJson: toUserKeyringJson(keyring),
  };
}

/** Kembalikan keyring dari JSON tersimpan, atau null. */
export function restoreKeyring(json) {
  if (!json) return null;
  try {
    return fromUserKeyringJson(JSON.parse(json));
  } catch {
    return null;
  }
}

export function payAddressOf(keyring) {
  return getPayAddressFromKeyring(keyring);
}

export function validatePayAddress(address) {
  return isValidPayAddress(address ?? "");
}

export {
  decodePayAddress,
  isValidPayAddress,
  PAY_ADDRESS_BYTE_LENGTH,
};
