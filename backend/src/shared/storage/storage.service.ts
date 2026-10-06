import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { Injectable, Logger } from '@nestjs/common';
import { UPLOAD_DIR } from '../../config/upload.config';
import { getFileExtension } from '../utils/file-validation.util';

/**
 * Secure file storage service.
 * Files are stored in a private directory that is NOT served statically.
 * Filenames are replaced with UUIDs to prevent collisions and path traversal.
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger('StorageService');
  private readonly uploadBasePath: string;

  constructor() {
    this.uploadBasePath = path.resolve(process.cwd(), UPLOAD_DIR);
    this.ensureDirectoryExists(this.uploadBasePath);
  }

  /**
   * Stores an uploaded file securely with a UUID-based filename.
   * Returns the stored filename (not the full path — never expose internal paths).
   */
  async storeFile(tempFilePath: string, originalFilename: string): Promise<string> {
    const ext = getFileExtension(originalFilename);
    const storedFilename = `${crypto.randomUUID()}.${ext}`;
    const destPath = path.join(this.uploadBasePath, storedFilename);

    try {
      await fs.promises.copyFile(tempFilePath, destPath);
      // Remove the temporary multer upload file
      await fs.promises.unlink(tempFilePath).catch(() => {});
      this.logger.log(`File stored securely: ${storedFilename}`);
      return storedFilename;
    } catch (error) {
      this.logger.error(`Failed to store file: ${error.message}`);
      // Clean up temp file on failure
      await fs.promises.unlink(tempFilePath).catch(() => {});
      throw error;
    }
  }

  /**
   * Retrieves the absolute path for a stored file.
   * Used internally for serving files through authenticated endpoints.
   */
  getFilePath(storedFilename: string): string {
    // Prevent path traversal by taking only the basename
    const safeName = path.basename(storedFilename);
    return path.join(this.uploadBasePath, safeName);
  }

  /**
   * Checks if a stored file exists.
   */
  async fileExists(storedFilename: string): Promise<boolean> {
    try {
      const filePath = this.getFilePath(storedFilename);
      await fs.promises.access(filePath, fs.constants.R_OK);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Deletes a stored file. Used for cleanup on upload failure.
   */
  async deleteFile(storedFilename: string): Promise<void> {
    try {
      const filePath = this.getFilePath(storedFilename);
      await fs.promises.unlink(filePath);
      this.logger.log(`File deleted: ${storedFilename}`);
    } catch {
      this.logger.warn(`Failed to delete file: ${storedFilename}`);
    }
  }

  /**
   * Ensures the upload directory exists. Creates it recursively if not.
   */
  private ensureDirectoryExists(dirPath: string): void {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
      this.logger.log(`Created upload directory: ${dirPath}`);
    }
  }
}
