import crypto from "node:crypto";

const SCRYPT_KEYLEN = 64;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivado = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString("hex");
  return salt + ":" + derivado;
}

export function verificarPassword(password: string, almacenado: string): boolean {
  const partes = almacenado.split(":");
  if (partes.length !== 2) return false;
  const [salt, hashHex] = partes;
  if (!salt || !hashHex) return false;
  const esperado = Buffer.from(hashHex, "hex");
  const actual = crypto.scryptSync(password, salt, esperado.length);
  if (actual.length !== esperado.length) return false;
  return crypto.timingSafeEqual(actual, esperado);
}

export function generarTokenSesion(): { token: string; tokenHash: string } {
  const token = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  return { token, tokenHash };
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function nuevoId(prefijo: string): string {
  return prefijo + "_" + crypto.randomUUID().replace(/-/g, "").slice(0, 16);
}
