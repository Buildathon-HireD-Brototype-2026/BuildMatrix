import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter | null = null;

  constructor() {
    this.initTransporter();
  }

  private initTransporter() {
    const host = process.env.SMTP_HOST;
    const port = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 587;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (host && user && pass) {
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });
      this.logger.log(`[MailService] Initialized SMTP transporter for host: ${host}`);
    } else {
      this.logger.warn(
        `[MailService] SMTP credentials not configured (SMTP_HOST / SMTP_USER / SMTP_PASS). Operating in Console Logger Fallback Mode.`,
      );
    }
  }

  async sendPasswordResetOtp(toEmail: string, otpCode: string, recipientName?: string): Promise<boolean> {
    const fromName = process.env.SMTP_FROM || 'HireD Support <noreply@hired.com>';
    const nameStr = recipientName || 'Company Partner';

    const subject = 'HireD - Company Password Reset Verification Code';
    const textContent = `Hello ${nameStr},\n\nYour verification code to reset your HireD company account password is: ${otpCode}\n\nThis OTP is valid for 10 minutes. If you did not request a password reset, please ignore this email.\n\nBest regards,\nHireD Team`;

    const htmlContent = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 8px;">
        <h2 style="color: #1a365d;">HireD Password Reset Request</h2>
        <p>Hello <strong>${nameStr}</strong>,</p>
        <p>You recently requested to reset your password for your HireD Company account. Use the OTP code below to complete your password reset:</p>
        <div style="background-color: #f7fafc; padding: 15px; border-radius: 6px; text-align: center; margin: 20px 0;">
          <span style="font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #2b6cb0;">${otpCode}</span>
        </div>
        <p>This code is valid for <strong>10 minutes</strong>. Do not share this OTP code with anyone.</p>
        <hr style="border: 0; border-top: 1px solid #e0e0e0; margin: 20px 0;" />
        <p style="font-size: 12px; color: #718096;">If you did not request a password reset, please ignore this email or contact support.</p>
      </div>
    `;

    if (this.transporter) {
      try {
        await this.transporter.sendMail({
          from: fromName,
          to: toEmail,
          subject,
          text: textContent,
          html: htmlContent,
        });
        this.logger.log(`[MailService] OTP email sent successfully to ${toEmail}`);
        return true;
      } catch (error: any) {
        this.logger.error(`[MailService] Failed to send email to ${toEmail}: ${error.message}`, error.stack);
        this.logConsoleOtp(toEmail, otpCode);
        return false;
      }
    } else {
      this.logConsoleOtp(toEmail, otpCode);
      return true;
    }
  }

  private logConsoleOtp(toEmail: string, otpCode: string) {
    this.logger.log(
      `\n===================================================\n` +
        `[DEV EMAIL OTP LOGGER]\n` +
        `To: ${toEmail}\n` +
        `Subject: HireD Password Reset Verification Code\n` +
        `OTP Code: ${otpCode}\n` +
        `Valid For: 10 minutes\n` +
        `===================================================\n`,
    );
  }
}
