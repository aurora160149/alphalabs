import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const SALT_BYTES = 16;
const KEY_LENGTH = 64;
const HASH_SEPARATOR = ":";

/**
 * 将明文密码进行哈希，返回 `salt:hash` 格式。
 */
export function hashPassword(plainPassword: string): string {
  const salt = randomBytes(SALT_BYTES).toString("hex");
  const hash = scryptSync(plainPassword, salt, KEY_LENGTH).toString("hex");

  return `${salt}${HASH_SEPARATOR}${hash}`;
}

/**
 * 校验明文密码与存储哈希是否匹配。
 */
export function verifyPassword(
  plainPassword: string,
  storedHash: string,
): boolean {
  const [salt, hash] = storedHash?.split(HASH_SEPARATOR) ?? [];

  if (!salt?.length || !hash?.length) {
    return false;
  }

  const expectedHashBuffer = Buffer.from(hash, "hex");
  const actualHashBuffer = scryptSync(plainPassword, salt, KEY_LENGTH);

  if (expectedHashBuffer.length !== actualHashBuffer.length) {
    return false;
  }

  return timingSafeEqual(expectedHashBuffer, actualHashBuffer);
}
