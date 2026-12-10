import { randomBytes } from "node:crypto";
import { argon2Verify, argon2id } from "hash-wasm";

export function passwordError(password: string): string | null {
  if (password.length < 15) return "Use at least 15 characters.";
  if (password.length > 200) return "Use 200 characters or fewer.";
  return null;
}

export function emailError(email: string): string | null {
  const value = email.trim().toLowerCase();
  if (value.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return "Enter a valid email address.";
  return null;
}

export async function hashPassword(password: string): Promise<string> {
  return argon2id({
    password,
    salt: randomBytes(16),
    parallelism: 1,
    iterations: 2,
    memorySize: 19456,
    hashLength: 32,
    outputType: "encoded",
  });
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  try {
    return await argon2Verify({ password, hash });
  } catch {
    return false;
  }
}

let decoy: Promise<string> | null = null;

export function decoyHash(): Promise<string> {
  decoy ??= hashPassword("decoy-password-not-used-for-login");
  return decoy;
}
