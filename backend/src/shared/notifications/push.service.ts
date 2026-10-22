import { Injectable, Logger } from '@nestjs/common';
import * as https from 'https';

export interface ExpoPushMessage {
  to: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  sound?: 'default' | null;
  badge?: number;
  priority?: 'default' | 'normal' | 'high';
  channelId?: string;
}

@Injectable()
export class PushNotificationService {
  private readonly logger = new Logger(PushNotificationService.name);

  /**
   * Send a push notification via Expo Push API.
   * Uses native HTTPS to avoid adding a new dependency.
   */
  async sendPush(message: ExpoPushMessage): Promise<void> {
    if (!message.to || !message.to.startsWith('ExponentPushToken[')) {
      this.logger.warn(`Invalid or missing Expo push token: ${message.to}`);
      return;
    }

    const payload = JSON.stringify({
      to: message.to,
      title: message.title,
      body: message.body,
      data: message.data ?? {},
      sound: message.sound ?? 'default',
      priority: message.priority ?? 'high',
      channelId: message.channelId ?? 'kyc-alerts',
    });

    return new Promise((resolve) => {
      const req = https.request(
        {
          hostname: 'exp.host',
          path: '/--/api/v2/push/send',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'Accept-Encoding': 'gzip, deflate',
            'Content-Length': Buffer.byteLength(payload),
          },
        },
        (res) => {
          let data = '';
          res.on('data', (chunk) => (data += chunk));
          res.on('end', () => {
            try {
              const parsed = JSON.parse(data);
              const ticket = parsed?.data;
              if (ticket?.status === 'ok') {
                this.logger.log(`✅ Push sent → ${message.to} | title: "${message.title}"`);
              } else {
                this.logger.warn(`⚠️ Push ticket issue: ${JSON.stringify(ticket)}`);
              }
            } catch {
              this.logger.warn(`⚠️ Could not parse Expo push response: ${data}`);
            }
            resolve();
          });
        },
      );

      req.on('error', (err) => {
        this.logger.error(`❌ Expo push request failed: ${err.message}`);
        resolve(); // non-fatal — don't block the approval/rejection
      });

      req.write(payload);
      req.end();
    });
  }

  /** KYC Approved notification */
  async sendKycApproved(pushToken: string, driverName: string): Promise<void> {
    await this.sendPush({
      to: pushToken,
      title: 'KYC Application Approved! 🎉',
      body: `Welcome aboard, ${driverName}! Your KYC documents have been verified. You can now go online to accept trips and receive payouts.`,
      data: { type: 'kyc_approved', screen: 'profile' },
      channelId: 'kyc-alerts',
      priority: 'high',
    });
  }

  /** KYC Rejected notification */
  async sendKycRejected(
    pushToken: string,
    driverName: string,
    reason?: string,
  ): Promise<void> {
    await this.sendPush({
      to: pushToken,
      title: 'KYC Documents Need Attention ⚠️',
      body: reason
        ? `Hi ${driverName}, your KYC was not approved: ${reason}. Please open the app to review and resubmit.`
        : `Hi ${driverName}, some of your KYC documents were not approved. Please open the app to review and resubmit.`,
      data: { type: 'kyc_rejected', screen: 'kyc' },
      channelId: 'kyc-alerts',
      priority: 'high',
    });
  }
}
