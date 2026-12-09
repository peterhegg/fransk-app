// @vitest-environment node
// Verifies the hand-rolled Web Push crypto against independent node:crypto code
// (RFC 8291 decryption, RFC 8292 JWT signature) so delivery bugs can be ruled in or out.
import { describe, it, expect } from "vitest";
import { createECDH, createHmac, createDecipheriv, createPublicKey, verify } from "node:crypto";
import { encryptPushPayload, makeVapidJwt } from "./cloudflare-worker.js";

const b64u = (buf) => Buffer.from(buf).toString("base64url");
const hmac = (key, data) => createHmac("sha256", key).update(data).digest();
const hkdf = (salt, ikm, info, len) => hmac(hmac(salt, ikm), Buffer.concat([info, Buffer.from([1])])).subarray(0, len);

function decrypt(body, uaEcdh, auth) {
  const salt = body.subarray(0, 16);
  const idLen = body[20];
  const asPub = body.subarray(21, 21 + idLen);
  const ct = body.subarray(21 + idLen);
  const secret = uaEcdh.computeSecret(asPub);
  const ikm = hkdf(auth, secret, Buffer.concat([Buffer.from("WebPush: info\0"), uaEcdh.getPublicKey(), asPub]), 32);
  const cek = hkdf(salt, ikm, Buffer.from("Content-Encoding: aes128gcm\0"), 16);
  const nonce = hkdf(salt, ikm, Buffer.from("Content-Encoding: nonce\0"), 12);
  const d = createDecipheriv("aes-128-gcm", cek, nonce);
  d.setAuthTag(ct.subarray(ct.length - 16));
  const plain = Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
  return plain.subarray(0, plain.lastIndexOf(2)).toString("utf8");
}

describe("web push crypto", () => {
  it("produces a payload a real user agent can decrypt (RFC 8291)", async () => {
    const ua = createECDH("prime256v1"); ua.generateKeys();
    const auth = Buffer.from(crypto.getRandomValues(new Uint8Array(16)));
    const sub = { keys: { p256dh: b64u(ua.getPublicKey()), auth: b64u(auth) } };
    const payload = { title: "L'Atelier", body: "Dagens økt venter – 10 minutter holder." };
    const body = Buffer.from(await encryptPushPayload(payload, sub));
    expect(JSON.parse(decrypt(body, ua, auth))).toEqual(payload);
  });

  it("signs a VAPID JWT the push service can verify (RFC 8292)", async () => {
    const k = createECDH("prime256v1"); k.generateKeys();
    const env = { VAPID_PUBLIC_KEY: b64u(k.getPublicKey()), VAPID_PRIVATE_KEY: b64u(k.getPrivateKey()) };
    const header = await makeVapidJwt("https://fcm.googleapis.com/fcm/send/abc", env);
    const [, t, kk] = header.match(/^vapid t=([^,]+),k=(.+)$/);
    expect(kk).toBe(env.VAPID_PUBLIC_KEY);
    const [h, p, sig] = t.split(".");
    expect(JSON.parse(Buffer.from(p, "base64url")).aud).toBe("https://fcm.googleapis.com");
    const pub = createPublicKey({ key: { kty: "EC", crv: "P-256", x: b64u(k.getPublicKey().subarray(1, 33)), y: b64u(k.getPublicKey().subarray(33)) }, format: "jwk" });
    expect(verify("sha256", Buffer.from(`${h}.${p}`), { key: pub, dsaEncoding: "ieee-p1363" }, Buffer.from(sig, "base64url"))).toBe(true);
  });
});
