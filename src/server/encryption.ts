import crypto from 'crypto';

const SECRET_SEED = process.env.ENCRYPTION_MASTER_KEY || process.env.GEMINI_API_KEY || 'audioverse-secure-master-seed-2026';
const KEY_HASH = crypto.createHash('sha256').update(SECRET_SEED).digest(); // 32 bytes

export function encryptSecret(plainText: string): string {
  if (!plainText) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', KEY_HASH, iv);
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
    const decipher = crypto.createDecipheriv('aes-256-gcm', KEY_HASH, iv);
    decipher.setAuthTag(tag);
    return decipher.update(content) + decipher.final('utf8');
  } catch (err) {
    console.error('Credential decryption failed:', err);
    return '';
  }
}

export function maskApiKey(apiKey: string): string {
  if (!apiKey || apiKey.length < 8) return 'AIza••••••••••••';
  const prefix = apiKey.slice(0, 4);
  const suffix = apiKey.slice(-4);
  return `${prefix}••••••••${suffix}`;
}

export function computeKeyFingerprint(apiKey: string): string {
  if (!apiKey) return '';
  return crypto.createHash('sha256').update(apiKey.trim()).digest('hex').slice(0, 16);
}
