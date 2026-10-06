import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { StorageService } from './storage.service';

describe('StorageService', () => {
  let service: StorageService;
  let testTmpDir: string;

  beforeEach(() => {
    testTmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'storage-test-tmp-'));
    service = new StorageService();
  });

  afterEach(() => {
    fs.rmSync(testTmpDir, { recursive: true, force: true });
  });

  it('should store file securely with a unique UUID filename and delete the temp file', async () => {
    const tempFile = path.join(testTmpDir, 'original.pdf');
    fs.writeFileSync(tempFile, 'file content dummy');

    const storedFilename = await service.storeFile(tempFile, 'my-license.pdf');

    expect(storedFilename).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$/);
    expect(fs.existsSync(tempFile)).toBe(false); // temp file cleaned up

    const storedPath = service.getFilePath(storedFilename);
    expect(fs.existsSync(storedPath)).toBe(true);

    // Clean up stored file
    await service.deleteFile(storedFilename);
    expect(await service.fileExists(storedFilename)).toBe(false);
  });

  it('should prevent path traversal when getting file path', () => {
    const safePath = service.getFilePath('../../etc/passwd');
    expect(safePath).not.toContain('..');
    expect(path.basename(safePath)).toBe('passwd');
  });

  it('should check if a file exists accurately', async () => {
    expect(await service.fileExists('non-existent-uuid.pdf')).toBe(false);

    const tempFile = path.join(testTmpDir, 'exist-check.jpg');
    fs.writeFileSync(tempFile, 'image bytes');
    const storedFilename = await service.storeFile(tempFile, 'photo.jpg');

    expect(await service.fileExists(storedFilename)).toBe(true);
    await service.deleteFile(storedFilename);
  });
});
