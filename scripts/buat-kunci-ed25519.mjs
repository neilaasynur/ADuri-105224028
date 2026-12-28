import { generateKeyPairSync } from "node:crypto";

const keyId = process.argv[2] ?? "aduri-ed25519-v1";
const { publicKey, privateKey } = generateKeyPairSync("ed25519", {
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});

console.log(`# Salin baris berikut ke .env.local (JANGAN commit ke Git):`);
console.log(`ED25519_KEY_ID=${keyId}`);
console.log(`ED25519_PRIVATE_KEY="${privateKey.trim().replace(/\n/g, "\\n")}"`);
console.log(`ED25519_PUBLIC_KEY="${publicKey.trim().replace(/\n/g, "\\n")}"`);
