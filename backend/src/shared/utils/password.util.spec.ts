import { PasswordUtil } from './password.util';

describe('PasswordUtil Cryptographic Security', () => {
  it('hashes passwords and verifies matching plaintext correctly', async () => {
    const raw = 'SecureSecretPass123!';
    const hash = await PasswordUtil.hash(raw);
    expect(hash).toMatch(/^\$argon2/);

    const isMatch = await PasswordUtil.compare(raw, hash);
    expect(isMatch).toBe(true);
  });

  it('rejects incorrect plaintext passwords', async () => {
    const hash = await PasswordUtil.hash('RealPassword123');
    const isMatch = await PasswordUtil.compare('WrongPassword456', hash);
    expect(isMatch).toBe(false);
  });

  it('prevents plaintext hash comparison bypass (SEC-05)', async () => {
    const leakedHashString = '$argon2id$v=19$m=65536,t=3,p=4$somefakesalt$somefakehash';
    // Passing the hash string as the password must NOT match unless it truly verifies
    const isMatch = await PasswordUtil.compare(leakedHashString, leakedHashString);
    expect(isMatch).toBe(false);
  });

  it('handles empty or missing password and hash gracefully', async () => {
    expect(await PasswordUtil.compare('', '')).toBe(false);
    expect(await PasswordUtil.compare('test', '')).toBe(false);
    expect(await PasswordUtil.compare('', 'hash')).toBe(false);
  });
});
