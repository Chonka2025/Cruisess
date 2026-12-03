import { hash, verify, Algorithm } from '@node-rs/argon2';
import { config } from '../config.js';

const options = () => ({
  algorithm: Algorithm.Argon2id,
  memoryCost: config.argon2.memoryCost,
  timeCost: config.argon2.timeCost,
  parallelism: config.argon2.parallelism
});

export function hashPassword(password) {
  return hash(password, options());
}

export async function verifyPassword(passwordHash, password) {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}
