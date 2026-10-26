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

  async sendOrderRejectionEmail(
    toEmail: string,
    details: {
      orderId: number;
      companyName: string;
      contactName?: string;
      pickupLocation: string;
      dropLocation: string;
      requestedDate: string | Date;
      requestedTime: string;
      vehicleType?: string;
      rejectionReason: string;
    },
  ): Promise<boolean> {
    const fromName = process.env.SMTP_FROM || 'HireD Logistics <noreply@hired.com>';
    const nameStr = details.contactName || details.companyName || 'Valued Partner';
    const subject = `Order #${details.orderId} Declined — HireD Logistics`;
    const formattedDate = details.requestedDate instanceof Date
      ? details.requestedDate.toISOString().split('T')[0]
      : String(details.requestedDate);

    const textContent =
      `Hello ${nameStr},\n\n` +
      `Your freight order #${details.orderId} from ${details.companyName} has been declined by HireD dispatch.\n\n` +
      `Reason for Rejection:\n` +
      `"${details.rejectionReason}"\n\n` +
      `Order Summary:\n` +
      `- Order ID: #${details.orderId}\n` +
      `- Route: ${details.pickupLocation} → ${details.dropLocation}\n` +
      `- Schedule: ${formattedDate} at ${details.requestedTime}\n` +
      `- Vehicle Type: ${details.vehicleType || 'Standard'}\n\n` +
      `If you have questions or require alternative options, please reach out to dispatch or submit a revised order via the HireD Company Portal.\n\n` +
      `Best regards,\nHireD Operations Team`;

    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1a202c;">
        <div style="margin-bottom: 20px; border-bottom: 1px solid #edf2f7; padding-bottom: 16px;">
          <h2 style="color: #e53e3e; margin: 0; font-size: 20px;">Order #${details.orderId} Declined</h2>
          <p style="margin: 4px 0 0 0; font-size: 13px; color: #718096;">HireD Freight Dispatch Notification</p>
        </div>

        <p style="font-size: 15px; line-height: 1.5; color: #4a5568;">
          Hello <strong>${nameStr}</strong>,
        </p>
        <p style="font-size: 14px; line-height: 1.5; color: #4a5568;">
          We regret to inform you that freight order <strong>#${details.orderId}</strong> placed by <strong>${details.companyName}</strong> could not be accepted by our dispatch team.
        </p>

        <div style="background-color: #fff5f5; border-left: 4px solid #e53e3e; padding: 14px 18px; border-radius: 6px; margin: 20px 0;">
          <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: #c53030; margin-bottom: 4px;">
            Reason for Rejection
          </div>
          <div style="font-size: 14px; color: #742a2a; font-weight: 600;">
            ${details.rejectionReason}
          </div>
        </div>

        <div style="background-color: #f7fafc; border: 1px solid #edf2f7; border-radius: 8px; padding: 16px; margin: 20px 0;">
          <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: #718096; margin-bottom: 12px;">
            Order Information
          </div>
          <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
            <tr>
              <td style="padding: 6px 0; color: #718096; width: 35%;">Order ID</td>
              <td style="padding: 6px 0; color: #1a202c; font-weight: 600;">#${details.orderId}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #718096;">Pickup</td>
              <td style="padding: 6px 0; color: #1a202c; font-weight: 500;">${details.pickupLocation}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #718096;">Drop-off</td>
              <td style="padding: 6px 0; color: #1a202c; font-weight: 500;">${details.dropLocation}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #718096;">Requested Schedule</td>
              <td style="padding: 6px 0; color: #1a202c; font-weight: 500;">${details.requestedDate} at ${details.requestedTime}</td>
            </tr>
            ${
              details.vehicleType
                ? `<tr>
                    <td style="padding: 6px 0; color: #718096;">Vehicle Type</td>
                    <td style="padding: 6px 0; color: #1a202c; font-weight: 500;">${details.vehicleType}</td>
                  </tr>`
                : ''
            }
          </table>
        </div>

        <p style="font-size: 13px; color: #718096; line-height: 1.5; margin-top: 20px;">
          If you have questions or require assistance adjusting this request, please contact dispatch or submit a new order through the HireD Company Portal.
        </p>

        <hr style="border: 0; border-top: 1px solid #edf2f7; margin: 24px 0;" />
        <p style="font-size: 12px; color: #a0aec0; margin: 0;">
          This is an automated operational notification from HireD Logistics.
        </p>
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
        this.logger.log(`[MailService] Order rejection email sent successfully to ${toEmail} for Order #${details.orderId}`);
        return true;
      } catch (error: any) {
        this.logger.error(`[MailService] Failed to send rejection email to ${toEmail}: ${error.message}`, error.stack);
        this.logConsoleOrderRejection(toEmail, details);
        return false;
      }
    } else {
      this.logConsoleOrderRejection(toEmail, details);
      return true;
    }
  }

  async sendOrderAcceptanceEmail(
    toEmail: string,
    details: {
      orderId: number;
      tripId: number;
      companyName: string;
      contactName?: string;
      pickupLocation: string;
      dropLocation: string;
      requestedDate: string | Date;
      requestedTime: string;
      vehicleType?: string;
      tripAmount: number | string;
    },
  ): Promise<boolean> {
    const fromName = process.env.SMTP_FROM || 'HireD Logistics <noreply@hired.com>';
    const nameStr = details.contactName || details.companyName || 'Valued Partner';
    const subject = `Order #${details.orderId} Accepted — Trip #${details.tripId} Created`;
    const formattedDate = details.requestedDate instanceof Date
      ? details.requestedDate.toISOString().split('T')[0]
      : String(details.requestedDate);
    const numericAmount = Number(details.tripAmount) || 0;

    const textContent =
      `Hello ${nameStr},\n\n` +
      `Great news! Your freight order #${details.orderId} has been accepted by HireD dispatch.\n\n` +
      `Trip #${details.tripId} has been created with fare: ₹${numericAmount.toFixed(2)}.\n\n` +
      `Route: ${details.pickupLocation} → ${details.dropLocation}\n` +
      `Schedule: ${formattedDate} at ${details.requestedTime}\n\n` +
      `You can track trip status in real-time through the HireD Company Portal.\n\n` +
      `Best regards,\nHireD Operations Team`;

    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1a202c;">
        <div style="margin-bottom: 20px; border-bottom: 1px solid #edf2f7; padding-bottom: 16px;">
          <h2 style="color: #2b6cb0; margin: 0; font-size: 20px;">Order #${details.orderId} Accepted</h2>
          <p style="margin: 4px 0 0 0; font-size: 13px; color: #718096;">Trip #${details.tripId} Dispatched</p>
        </div>

        <p style="font-size: 15px; color: #4a5568;">Hello <strong>${nameStr}</strong>,</p>
        <p style="font-size: 14px; color: #4a5568;">
          Your freight order placed by <strong>${details.companyName}</strong> has been accepted and dispatched as <strong>Trip #${details.tripId}</strong>.
        </p>

        <div style="background-color: #ebf8ff; border-left: 4px solid #3182ce; padding: 14px 18px; border-radius: 6px; margin: 20px 0;">
          <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: #2b6cb0; margin-bottom: 4px;">Agreed Fare</div>
          <div style="font-size: 20px; font-weight: 700; color: #1a365d;">₹${numericAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
        </div>

        <div style="background-color: #f7fafc; border: 1px solid #edf2f7; border-radius: 8px; padding: 16px; margin: 20px 0;">
          <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
            <tr>
              <td style="padding: 6px 0; color: #718096; width: 35%;">Order / Trip</td>
              <td style="padding: 6px 0; color: #1a202c; font-weight: 600;">Order #${details.orderId} → Trip #${details.tripId}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #718096;">Pickup</td>
              <td style="padding: 6px 0; color: #1a202c;">${details.pickupLocation}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #718096;">Drop-off</td>
              <td style="padding: 6px 0; color: #1a202c;">${details.dropLocation}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #718096;">Schedule</td>
              <td style="padding: 6px 0; color: #1a202c;">${details.requestedDate} at ${details.requestedTime}</td>
            </tr>
          </table>
        </div>

        <hr style="border: 0; border-top: 1px solid #edf2f7; margin: 24px 0;" />
        <p style="font-size: 12px; color: #a0aec0; margin: 0;">HireD Logistics Automated Notifications</p>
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
        this.logger.log(`[MailService] Order acceptance email sent to ${toEmail} for Order #${details.orderId}`);
        return true;
      } catch (error: any) {
        this.logger.error(`[MailService] Failed to send acceptance email: ${error.message}`);
        this.logConsoleOrderAcceptance(toEmail, details);
        return false;
      }
    } else {
      this.logConsoleOrderAcceptance(toEmail, details);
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

  private logConsoleOrderRejection(toEmail: string, details: any) {
    this.logger.log(
      `\n===================================================\n` +
        `[DEV EMAIL NOTIFICATION - ORDER REJECTED]\n` +
        `To: ${toEmail}\n` +
        `Subject: Order #${details.orderId} Declined — HireD Logistics\n` +
        `Company: ${details.companyName}\n` +
        `Reason: "${details.rejectionReason}"\n` +
        `Route: ${details.pickupLocation} → ${details.dropLocation}\n` +
        `===================================================\n`,
    );
  }

  private logConsoleOrderAcceptance(toEmail: string, details: any) {
    this.logger.log(
      `\n===================================================\n` +
        `[DEV EMAIL NOTIFICATION - ORDER ACCEPTED]\n` +
        `To: ${toEmail}\n` +
        `Subject: Order #${details.orderId} Accepted — Trip #${details.tripId} Created\n` +
        `Company: ${details.companyName}\n` +
        `Trip Amount: ₹${details.tripAmount}\n` +
        `===================================================\n`,
    );
  }

  async sendStatementRejectionEmail(
    toEmail: string,
    details: {
      statementId: number;
      companyName: string;
      creatorName?: string;
      rejectedByName: string;
      month: number;
      year: number;
      netAmount: number | string;
      rejectionReason: string;
    },
  ): Promise<boolean> {
    const fromName = process.env.SMTP_FROM || 'HireD Finance <noreply@hired.com>';
    const nameStr = details.creatorName || 'Administrator';
    const refCode = `#STM-${String(details.statementId).padStart(4, '0')}`;
    const subject = `[Action Required] Monthly Statement ${refCode} Rejected by ${details.rejectedByName}`;
    const monthNames = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const periodStr = `${monthNames[details.month] || details.month} ${details.year}`;
    const formattedAmount = `₹${Number(details.netAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

    const textContent =
      `Hello ${nameStr},\n\n` +
      `Your monthly statement ${refCode} for ${details.companyName} (${periodStr}) was rejected during second-admin peer review by ${details.rejectedByName}.\n\n` +
      `Reason for Rejection:\n` +
      `"${details.rejectionReason}"\n\n` +
      `Statement Summary:\n` +
      `- Reference: ${refCode}\n` +
      `- Company: ${details.companyName}\n` +
      `- Billing Period: ${periodStr}\n` +
      `- Net Statement: ${formattedAmount}\n\n` +
      `Please log into the HireD Operations Admin Portal to inspect the dispatches, update expenses or trip details, and re-generate the statement.\n\n` +
      `Best regards,\nHireD Financial Accounting Team`;

    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1a202c;">
        <div style="margin-bottom: 20px; border-bottom: 1px solid #edf2f7; padding-bottom: 16px;">
          <h2 style="color: #e53e3e; margin: 0; font-size: 20px;">Monthly Statement Rejected</h2>
          <p style="margin: 4px 0 0 0; font-size: 13px; color: #718096;">Two-Admin Verification Audit • Action Required</p>
        </div>

        <p style="font-size: 15px; line-height: 1.5; color: #4a5568;">
          Hello <strong>${nameStr}</strong>,
        </p>
        <p style="font-size: 14px; line-height: 1.6; color: #4a5568;">
          Your monthly statement <strong>${refCode}</strong> for <strong>${details.companyName}</strong> (${periodStr}) was rejected during peer verification by <strong>${details.rejectedByName}</strong>.
        </p>

        <div style="background-color: #fff5f5; border-left: 4px solid #e53e3e; padding: 14px 16px; margin: 20px 0; border-radius: 0 8px 8px 0;">
          <div style="font-size: 12px; font-weight: bold; color: #c53030; text-transform: uppercase; margin-bottom: 4px;">Rejection Reason</div>
          <div style="font-size: 14px; color: #2d3748; line-height: 1.5;">${details.rejectionReason}</div>
        </div>

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 13px;">
          <tr>
            <td style="padding: 8px 0; color: #718096; border-bottom: 1px solid #edf2f7;">Company</td>
            <td style="padding: 8px 0; font-weight: 600; text-align: right; border-bottom: 1px solid #edf2f7;">${details.companyName}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #718096; border-bottom: 1px solid #edf2f7;">Billing Period</td>
            <td style="padding: 8px 0; font-weight: 600; text-align: right; border-bottom: 1px solid #edf2f7;">${periodStr}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #718096; border-bottom: 1px solid #edf2f7;">Net Amount</td>
            <td style="padding: 8px 0; font-weight: 700; color: #1a202c; text-align: right; border-bottom: 1px solid #edf2f7;">${formattedAmount}</td>
          </tr>
        </table>

        <p style="font-size: 13px; color: #4a5568; line-height: 1.6;">
          Please log into the HireD Operations Admin Portal to review the dispatches, update expenses or trip details if needed, and re-generate the statement.
        </p>

        <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 24px 0 16px 0;" />
        <p style="font-size: 11px; color: #a0aec0; text-align: center; margin: 0;">
          HireD Financial Accounting Ledger • Two-Admin Authorization Guard
        </p>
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
        this.logger.log(`[MailService] Statement rejection email sent successfully to ${toEmail}`);
        return true;
      } catch (error: any) {
        this.logger.error(`[MailService] Failed to send rejection email to ${toEmail}: ${error.message}`);
        this.logConsoleStatementRejection(toEmail, details);
        return false;
      }
    } else {
      this.logConsoleStatementRejection(toEmail, details);
      return true;
    }
  }

  async sendStatementPublishedEmail(
    toEmail: string,
    details: {
      statementId: number;
      companyName: string;
      month: number;
      year: number;
      netAmount: number;
      totalTrips: number;
      invoiceNumber?: string;
    },
  ): Promise<boolean> {
    const fromName = process.env.SMTP_FROM || 'HireD Billing <billing@hired.com>';
    const refCode = `#STM-${String(details.statementId).padStart(4, '0')}`;
    const subject = `Month-End Billing Statement ${refCode} Published — HireD Logistics`;
    const monthNames = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const periodStr = `${monthNames[details.month] || details.month} ${details.year}`;
    const formattedAmount = `₹${Number(details.netAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

    const textContent =
      `Hello ${details.companyName},\n\n` +
      `Your monthly billing statement ${refCode} for ${periodStr} has been finalized, dual-verified, and published to your HireD corporate portal.\n\n` +
      `Statement Summary:\n` +
      `- Reference: ${refCode}\n` +
      `- Billing Period: ${periodStr}\n` +
      `- Total Dispatches: ${details.totalTrips}\n` +
      `- Net Statement Amount: ${formattedAmount}\n\n` +
      `You can now view itemized route dispatches and reconcile account balances via your corporate portal:\n` +
      `${process.env.B2B_PORTAL_URL || 'https://partner.hired.com'}/billing/statements/${details.statementId}\n\n` +
      `Best regards,\nHireD Financial Accounting Team`;

    const htmlContent = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff; color: #1a202c;">
        <div style="margin-bottom: 20px; border-bottom: 1px solid #edf2f7; padding-bottom: 16px;">
          <h2 style="color: #0d9488; margin: 0; font-size: 20px;">Monthly Statement Published</h2>
          <p style="margin: 4px 0 0 0; font-size: 13px; color: #718096;">Verified & Released to Corporate Portal</p>
        </div>

        <p style="font-size: 15px; line-height: 1.5; color: #4a5568;">
          Hello <strong>${details.companyName}</strong>,
        </p>
        <p style="font-size: 14px; line-height: 1.6; color: #4a5568;">
          Your monthly billing statement <strong>${refCode}</strong> for <strong>${periodStr}</strong> has been audited, dual-verified by HireD finance, and officially released to your partner portal.
        </p>

        <div style="background-color: #f0fdf4; border-left: 4px solid #10b981; padding: 14px 16px; margin: 20px 0; border-radius: 0 8px 8px 0;">
          <div style="font-size: 12px; font-weight: bold; color: #047857; text-transform: uppercase; margin-bottom: 4px;">Statement Ready for Review</div>
          <div style="font-size: 14px; color: #065f46; line-height: 1.5;">Total Net Amount: <strong>${formattedAmount}</strong> across ${details.totalTrips} completed dispatches.</div>
        </div>

        <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 13px;">
          <tr>
            <td style="padding: 8px 0; color: #718096; border-bottom: 1px solid #edf2f7;">Statement Reference</td>
            <td style="padding: 8px 0; font-weight: 600; text-align: right; border-bottom: 1px solid #edf2f7;">${refCode}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #718096; border-bottom: 1px solid #edf2f7;">Billing Period</td>
            <td style="padding: 8px 0; font-weight: 600; text-align: right; border-bottom: 1px solid #edf2f7;">${periodStr}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #718096; border-bottom: 1px solid #edf2f7;">Completed Dispatches</td>
            <td style="padding: 8px 0; font-weight: 600; text-align: right; border-bottom: 1px solid #edf2f7;">${details.totalTrips} Trips</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #718096; border-bottom: 1px solid #edf2f7;">Net Amount</td>
            <td style="padding: 8px 0; font-weight: 700; color: #0d9488; text-align: right; border-bottom: 1px solid #edf2f7; font-size: 15px;">${formattedAmount}</td>
          </tr>
        </table>

        <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 24px 0 16px 0;" />
        <p style="font-size: 11px; color: #a0aec0; text-align: center; margin: 0;">
          HireD Financial Accounting & Enterprise Billing • Automated Notification
        </p>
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
        this.logger.log(`[MailService] Statement published email sent successfully to ${toEmail}`);
        return true;
      } catch (error: any) {
        this.logger.error(`[MailService] Failed to send published email to ${toEmail}: ${error.message}`);
        this.logConsoleStatementPublished(toEmail, details);
        return false;
      }
    } else {
      this.logConsoleStatementPublished(toEmail, details);
      return true;
    }
  }

  private logConsoleStatementPublished(toEmail: string, details: any) {
    this.logger.log(
      `\n===================================================\n` +
        `[DEV EMAIL NOTIFICATION - STATEMENT PUBLISHED]\n` +
        `To: ${toEmail}\n` +
        `Subject: Month-End Statement #STM-${String(details.statementId).padStart(4, '0')} Published\n` +
        `Company: ${details.companyName}\n` +
        `Billing Period: ${details.month}/${details.year}\n` +
        `Net Amount: ₹${details.netAmount}\n` +
        `Trips: ${details.totalTrips}\n` +
        `===================================================\n`,
    );
  }

  private logConsoleStatementRejection(toEmail: string, details: any) {
    this.logger.log(
      `\n===================================================\n` +
        `[DEV EMAIL NOTIFICATION - STATEMENT REJECTED]\n` +
        `To: ${toEmail}\n` +
        `Subject: [Action Required] Monthly Statement #STM-${String(details.statementId).padStart(4, '0')} Rejected\n` +
        `Company: ${details.companyName}\n` +
        `Rejected By: ${details.rejectedByName}\n` +
        `Reason: "${details.rejectionReason}"\n` +
        `Net Amount: ₹${details.netAmount}\n` +
        `===================================================\n`,
    );
  }
}
