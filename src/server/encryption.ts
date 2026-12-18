/Users/adityapaikaray/.zprofile:19: no such file or directory: /opt/homebrew/bin/brew
import crypto from 'crypto';

function getKeyHash() {
  const secretSeed = process.env.ENCRYPTION_MASTER_KEY;
  if (!secretSeed || secretSeed.length < 32) {
    throw new Error('ENCRYPTION_MASTER_KEY must be configured with at least 32 characters.');
  }
  return crypto.createHash('sha256').update(secretSeed).digest();
}

export function encryptSecret(plainText: string): string {
  if (!plainText) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getKeyHash(), iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecret(cipherText: string): string {
  if (!cipherText || !cipherText.includes(':')) return '';
  try {
    const [ivHex, tagHex, contentHex] = cipherText.split(':');
    if (!ivHex || !tagHex || !contentHex) return '';
    const iv = Buffer.from(ivHex, 'hex');
    const tag = Buffer.from(tagHex, 'hex');
    const content = Buffer.from(contentHex, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', getKeyHash(), iv);
    decipher.setAuthTag(tag);
    return decipher.update(content) + decipher.final('utf8');
  } catch (err) {
    console.error('Credential decryption failed. Check encryption key configuration and ciphertext integrity.');
    return '';
  }
}

export function maskApiKey(apiKey: string): string {
  if (!apiKey) return '';
  if (apiKey.length < 10) return `${apiKey.slice(0, 2)}••••••`;
  return `${apiKey.slice(0, 4)}••••••••${apiKey.slice(-4)}`;
}

export function computeKeyFingerprint(apiKey: string): string {
  if (!apiKey) return '';
  return crypto.createHash('sha256').update(apiKey.trim()).digest('hex').slice(0, 16);
}
