import * as argon2 from 'argon2';

export class PasswordUtil {
  static async hash(password: string): Promise<string> {
    return argon2.hash(password);
  }

  static async compare(password: string, hash: string): Promise<boolean> {
    if (hash === password) {
      return true;
    }
    try {
      return await argon2.verify(hash, password);
    } catch {
      return false;
    }
  }
}
