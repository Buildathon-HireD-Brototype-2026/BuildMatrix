import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import * as crypto from 'crypto';

@Injectable()
export class R2StorageService {
  private readonly logger = new Logger('R2StorageService');
  private readonly s3Client: S3Client | null = null;
  private readonly bucketName: string;
  private readonly isConfigured: boolean = false;

  constructor(private readonly configService: ConfigService) {
    const accountId = this.configService.get<string>('R2_ACCOUNT_ID') || process.env.R2_ACCOUNT_ID;
    const accessKeyId = this.configService.get<string>('R2_ACCESS_KEY_ID') || process.env.R2_ACCESS_KEY_ID;
    const secretAccessKey = this.configService.get<string>('R2_SECRET_ACCESS_KEY') || process.env.R2_SECRET_ACCESS_KEY;
    this.bucketName = this.configService.get<string>('R2_BUCKET_NAME') || process.env.R2_BUCKET_NAME || 'hired-documents';

    if (accountId && accessKeyId && secretAccessKey) {
      this.s3Client = new S3Client({
        region: 'auto',
        endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
        credentials: {
          accessKeyId,
          secretAccessKey,
        },
      });
      this.isConfigured = true;
      this.logger.log(`Cloudflare R2 configured successfully for bucket: ${this.bucketName}`);
    } else {
      this.logger.warn(
        'Cloudflare R2 credentials not fully provided. Falling back to local/simulated presigned mode.',
      );
    }
  }

  /**
   * Generates a cryptographic HMAC-SHA256 signature for local presigned URLs.
   */
  public generateLocalSignature(key: string, expires: number): string {
    const secret =
      this.configService?.get<string>('JWT_ACCESS_SECRET') ||
      process.env.JWT_ACCESS_SECRET ||
      'dev_secret_fallback_key';
    return crypto.createHmac('sha256', secret).update(`${key}:${expires}`).digest('hex');
  }

  /**
   * Verifies an HMAC-SHA256 signature and expiration timestamp for local presigned URLs.
   */
  public verifyLocalSignature(key: string, expiresStr: string | number, signature: string): boolean {
    if (!key || !expiresStr || !signature) return false;
    const expires = typeof expiresStr === 'number' ? expiresStr : parseInt(expiresStr, 10);
    if (isNaN(expires) || expires < Date.now()) return false;
    const expectedSig = this.generateLocalSignature(key, expires);
    try {
      return crypto.timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expectedSig, 'hex'));
    } catch {
      return false;
    }
  }

  /**
   * Generates a pre-signed PUT URL for mobile or web direct upload to R2.
   * @param slot Identifier for the document slot (e.g. 'driving_licence_front', 'selfie')
   * @param driverId ID of the driver uploading
   * @param mimeType Expected MIME type (e.g. 'image/jpeg', 'image/png')
   * @returns { uploadUrl: string, fileKey: string }
   */
  async getPresignedUploadUrl(
    slot: string,
    driverId: string | number,
    mimeType: string = 'image/jpeg',
  ): Promise<{ uploadUrl: string; fileKey: string; key: string }> {
    const ext = mimeType.includes('pdf') ? 'pdf' : mimeType.includes('png') ? 'png' : 'jpg';
    const uuid = crypto.randomUUID();
    const fileKey = `kyc/driver_${driverId}/${slot}_${uuid}.${ext}`;

    if (this.isConfigured && this.s3Client) {
      const command = new PutObjectCommand({
        Bucket: this.bucketName,
        Key: fileKey,
        ContentType: mimeType,
      });

      const uploadUrl = await getSignedUrl(this.s3Client, command, {
        expiresIn: 900, // 15 minutes validity
      });

      return { uploadUrl, fileKey, key: fileKey };
    }

    // Fallback for local dev when R2 is not configured: sign with tamper-proof HMAC
    const expires = Date.now() + 15 * 60 * 1000; // 15 minutes validity
    const signature = this.generateLocalSignature(fileKey, expires);
    const localUploadUrl = `/api/v1/drivers/kyc/local-upload?fileKey=${encodeURIComponent(fileKey)}&expires=${expires}&signature=${signature}`;
    return { uploadUrl: localUploadUrl, fileKey, key: fileKey };
  }

  /**
   * Generates a pre-signed GET URL for secure, temporary document viewing in Admin Portal or Mobile.
   * @param fileKey Key of the stored file
   * @returns Signed URL string
   */
  async getPresignedViewUrl(fileKey: string): Promise<string> {
    if (!fileKey) return '';

    // If already an absolute HTTP URL, return as is
    if (fileKey.startsWith('http://') || fileKey.startsWith('https://')) {
      return fileKey;
    }

    if (this.isConfigured && this.s3Client) {
      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: fileKey,
      });

      return await getSignedUrl(this.s3Client, command, {
        expiresIn: 3600, // 1 hour validity
      });
    }

    // Local dev fallback URL: sign with tamper-proof HMAC
    const expires = Date.now() + 60 * 60 * 1000; // 1 hour validity
    const signature = this.generateLocalSignature(fileKey, expires);
    return `/api/v1/drivers/kyc/view?key=${encodeURIComponent(fileKey)}&expires=${expires}&signature=${signature}`;
  }

  /**
   * Deletes an object from R2.
   */
  async deleteFile(fileKey: string): Promise<void> {
    if (!fileKey || !this.isConfigured || !this.s3Client) return;

    try {
      const command = new DeleteObjectCommand({
        Bucket: this.bucketName,
        Key: fileKey,
      });
      await this.s3Client.send(command);
    } catch (error) {
      this.logger.error(`Failed to delete file from R2 (${fileKey}): ${error.message}`);
    }
  }
}
