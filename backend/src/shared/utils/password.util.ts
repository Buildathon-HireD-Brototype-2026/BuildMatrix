import * as argon2 from 'argon2';
import * as crypto from 'crypto';

export class PasswordUtil {
  static async hash(password: string): Promise<string> {
    return argon2.hash(password);
  }

  static async compare(password: string, hash: string): Promise<boolean> {
    if (!password || !hash) {
      return false;
    }
    try {
      return await argon2.verify(hash, password);
    } catch {
      return false;
    }
  }

  static hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  static async compareToken(token: string, hash: string): Promise<boolean> {
    if (hash.startsWith('$argon2')) {
      return this.compare(token, hash);
    }
    const tokenHash = this.hashToken(token);
    try {
      return crypto.timingSafeEqual(Buffer.from(tokenHash), Buffer.from(hash));
    } catch {
      return false;
    }
  }
}
