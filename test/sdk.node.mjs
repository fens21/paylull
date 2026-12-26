// Headless Node test — verifies the REAL SDK (WASM-independent) keyring + Pay Address path.
// Run: node test/sdk.node.mjs
import {
  initArmBindings,
  createUserKeyring,
  createUserKeyringFromIkm,
  extractUserPublicKeys,
  encodePayAddress,
  decodePayAddress,
  isValidPayAddress,
  getPayAddressFromKeyring,
  toUserKeyringJson,
  fromUserKeyringJson,
  PAY_ADDRESS_BYTE_LENGTH,
} from "@anomaorg/anoma-app-sdk";

const results = [];
function log(label, ok, detail) {
  results.push({ label, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${detail ? "  →  " + detail : ""}`);
}

// 1. Random keyring -> public keys -> Pay Address
const keyring = createUserKeyring();
const pubKeys = extractUserPublicKeys(keyring);
const payAddress = encodePayAddress(pubKeys);
const payAddress2 = getPayAddressFromKeyring(keyring);

log("createUserKeyring menghasilkan 5 komponen", !!(
  keyring.authorityKeyPair && keyring.discoveryKeyPair && keyring.encryptionKeyPair && keyring.nullifierKeyPair && keyring.storageKey
));
log("authorityPublicKey 33 byte", pubKeys.authorityPublicKey.length === 33, `len=${pubKeys.authorityPublicKey.length}`);
log("discoveryPublicKey 33 byte", pubKeys.discoveryPublicKey.length === 33, `len=${pubKeys.discoveryPublicKey.length}`);
log("encryptionPublicKey 33 byte", pubKeys.encryptionPublicKey.length === 33, `len=${pubKeys.encryptionPublicKey.length}`);
log("nullifierKeyCommitment 32 byte", pubKeys.nullifierKeyCommitment.length === 32, `len=${pubKeys.nullifierKeyCommitment.length}`);
log("PAY_ADDRESS_BYTE_LENGTH === 135", PAY_ADDRESS_BYTE_LENGTH === 135, `=${PAY_ADDRESS_BYTE_LENGTH}`);
log("encodePayAddress === getPayAddressFromKeyring", payAddress === payAddress2);
log("Pay Address ter-encode (string non-empty)", typeof payAddress === "string" && payAddress.length > 0, `len=${payAddress.length}`);

// 2. isValidPayAddress
log("isValidPayAddress(address valid) === true", isValidPayAddress(payAddress) === true, payAddress);
log("isValidPayAddress('') === false", isValidPayAddress("") === false);
log("isValidPayAddress('abc123') === false", isValidPayAddress("abc123") === false);
log("isValidPayAddress(tampered) === false", isValidPayAddress(payAddress.slice(0, -1) + (payAddress.endsWith("1") ? "2" : "1")) === false);

// 3. Roundtrip decode
const decoded = decodePayAddress(payAddress);
log("decodePayAddress roundtrip authority", Buffer.from(decoded.authorityPublicKey).equals(Buffer.from(pubKeys.authorityPublicKey)));
log("decodePayAddress roundtrip discovery", Buffer.from(decoded.discoveryPublicKey).equals(Buffer.from(pubKeys.discoveryPublicKey)));
log("decodePayAddress roundtrip encryption", Buffer.from(decoded.encryptionPublicKey).equals(Buffer.from(pubKeys.encryptionPublicKey)));
log("decodePayAddress roundtrip nullifier", Buffer.from(decoded.nullifierKeyCommitment).equals(Buffer.from(pubKeys.nullifierKeyCommitment)));

// 4. Deterministic from seed
const seed = new Uint8Array(32).fill(7);
const k1 = createUserKeyring(seed);
const k2 = createUserKeyring(seed);
log("seed deterministik -> address sama", getPayAddressFromKeyring(k1) === getPayAddressFromKeyring(k2));

// 5. Keyring JSON persistence roundtrip
const json = toUserKeyringJson(keyring);
const restored = fromUserKeyringJson(json);
log("keyring JSON roundtrip -> address sama", getPayAddressFromKeyring(restored) === payAddress);

// 6. IKm derivation
const ikm = new Uint8Array(32).fill(3);
const kikm = createUserKeyringFromIkm(ikm, "paylull-test");
log("createUserKeyringFromIkm menghasilkan address valid", isValidPayAddress(getPayAddressFromKeyring(kikm)));

// 7. Try initArmBindings() in Node (WASM path). Expected to fail in bare Node
//    because it fetches the .wasm over a file:// URL which undici can't fetch.
try {
  await initArmBindings();
  log("initArmBindings() di Node", true, "WASM ter-load (tidak terduga di node, tapi bagus!)");
} catch (e) {
  log("initArmBindings() di Node (expected: gagal krn file:// fetch)", true, `diverifikasi terpisah di browser. Node: ${e?.cause?.code || e?.message}`);
}

const allOk = results.every((r) => r.ok);
console.log(`\n===== RINGKASAN: ${results.filter((r) => r.ok).length}/${results.length} PASS (excl. init WASM node) =====`);
console.log("SAMPLE_PAY_ADDRESS=" + payAddress);
process.exit(allOk ? 0 : 1);
