import { MailService, StatementPublishedEmailPayload } from './mail.service';
import * as nodemailer from 'nodemailer';

jest.mock('nodemailer');

describe('MailService (PRD B-07 Partner Notification)', () => {
  let service: MailService;
  let mockTransporter: any;
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...originalEnv };

    mockTransporter = {
      sendMail: jest.fn().mockResolvedValue({ messageId: 'msg-12345' }),
    };
    (nodemailer.createTransport as jest.Mock).mockReturnValue(mockTransporter);
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('Initialization', () => {
    it('initializes SMTP transporter when credentials are present', () => {
      process.env.SMTP_HOST = 'smtp.example.com';
      process.env.SMTP_PORT = '587';
      process.env.SMTP_USER = 'user@example.com';
      process.env.SMTP_PASS = 'secret123';

      service = new MailService();
      expect(nodemailer.createTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          host: 'smtp.example.com',
          port: 587,
          secure: false,
          auth: { user: 'user@example.com', pass: 'secret123' },
        }),
      );
    });

    it('falls back to console mode when credentials are missing', () => {
      delete process.env.SMTP_HOST;
      delete process.env.SMTP_USER;
      delete process.env.SMTP_PASS;

      service = new MailService();
      expect(nodemailer.createTransport).not.toHaveBeenCalled();
    });
  });

  describe('sendStatementPublishedEmail (PRD B-07 / Issue #70)', () => {
    const payload: StatementPublishedEmailPayload = {
      statementId: 101,
      statementNumber: '#STM-0101',
      companyName: 'Apex Logistics Ltd',
      contactName: 'John Doe',
      month: 10,
      year: 2026,
      totalTrips: 15,
      totalFreightAmount: 50000.0,
      totalExpenses: 2500.0,
      netPayableAmount: 52500.0,
      portalUrl: 'http://localhost:5174/billing/statements/101',
    };

    it('successfully delivers published statement email via SMTP transporter with full metrics', async () => {
      process.env.SMTP_HOST = 'smtp.example.com';
      process.env.SMTP_USER = 'user';
      process.env.SMTP_PASS = 'pass';
      service = new MailService();

      const result = await service.sendStatementPublishedEmail('billing@apexlogistics.com', payload);

      expect(result).toBe(true);
      expect(mockTransporter.sendMail).toHaveBeenCalledTimes(1);

      const mailOptions = mockTransporter.sendMail.mock.calls[0][0];
      expect(mailOptions.to).toBe('billing@apexlogistics.com');
      expect(mailOptions.subject).toBe('[HireD] Monthly Statement Published - October 2026 (Apex Logistics Ltd)');
      expect(mailOptions.text).toContain('Dear John Doe');
      expect(mailOptions.text).toContain('#STM-0101');
      expect(mailOptions.text).toContain('Total Fulfilled Trips: 15');
      expect(mailOptions.text).toContain('Freight Gross: ₹50,000.00');
      expect(mailOptions.text).toContain('Itemized Route Expenses: ₹2,500.00');
      expect(mailOptions.text).toContain('Total Amount Payable: ₹52,500.00');
      expect(mailOptions.text).toContain('http://localhost:5174/billing/statements/101');
      expect(mailOptions.text).toContain('NEFT/RTGS bank transfer');

      expect(mailOptions.html).toContain('HireD Transportation Management');
      expect(mailOptions.html).toContain('Dear <strong>John Doe</strong>');
      expect(mailOptions.html).toContain('#STM-0101');
      expect(mailOptions.html).toContain('15');
      expect(mailOptions.html).toContain('₹50,000.00');
      expect(mailOptions.html).toContain('₹2,500.00');
      expect(mailOptions.html).toContain('₹52,500.00');
      expect(mailOptions.html).toContain('http://localhost:5174/billing/statements/101');
      expect(mailOptions.html).toContain('Settlement Instructions:');
    });

    it('formats string month and defaults fallback contact name to company name', async () => {
      process.env.SMTP_HOST = 'smtp.example.com';
      process.env.SMTP_USER = 'user';
      process.env.SMTP_PASS = 'pass';
      service = new MailService();

      const stringMonthPayload: StatementPublishedEmailPayload = {
        statementId: 202,
        companyName: 'Brototype Freight Corp',
        month: 'November',
        year: 2026,
        totalTrips: 8,
        totalFreightAmount: 30000,
        totalExpenses: 1200,
        netPayableAmount: 31200,
      };

      await service.sendStatementPublishedEmail('accounts@brototype.com', stringMonthPayload);

      const mailOptions = mockTransporter.sendMail.mock.calls[0][0];
      expect(mailOptions.subject).toBe('[HireD] Monthly Statement Published - November 2026 (Brototype Freight Corp)');
      expect(mailOptions.text).toContain('Dear Brototype Freight Corp');
      expect(mailOptions.text).toContain('#STM-0202');
      expect(mailOptions.text).toContain('http://localhost:5174/billing');
    });

    it('falls back to console logger and returns true when SMTP is unconfigured', async () => {
      delete process.env.SMTP_HOST;
      delete process.env.SMTP_USER;
      delete process.env.SMTP_PASS;
      service = new MailService();

      const result = await service.sendStatementPublishedEmail('partner@apex.com', payload);
      expect(result).toBe(true);
      expect(mockTransporter.sendMail).not.toHaveBeenCalled();
    });

    it('gracefully handles SMTP transporter failure and returns false without throwing', async () => {
      process.env.SMTP_HOST = 'smtp.example.com';
      process.env.SMTP_USER = 'user';
      process.env.SMTP_PASS = 'pass';
      service = new MailService();

      mockTransporter.sendMail.mockRejectedValueOnce(new Error('Connection timeout to mail server'));

      const result = await service.sendStatementPublishedEmail('partner@apex.com', payload);
      expect(result).toBe(false);
    });
  });

  describe('Other Operational Partner Notifications', () => {
    it('sends order rejection email with reason', async () => {
      process.env.SMTP_HOST = 'smtp.example.com';
      process.env.SMTP_USER = 'user';
      process.env.SMTP_PASS = 'pass';
      service = new MailService();

      const ok = await service.sendOrderRejectionEmail('client@test.com', {
        orderId: 55,
        companyName: 'Apex Logistics',
        rejectionReason: 'Vehicle unavailable for heavy cargo',
        pickupLocation: 'Zone A',
        dropLocation: 'Zone B',
        requestedDate: '2026-10-26',
        requestedTime: '10:00',
      });
      expect(ok).toBe(true);
      expect(mockTransporter.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'client@test.com',
          subject: expect.stringContaining('Order #55 Declined'),
        }),
      );
    });

    it('escapes user inputs to prevent HTML and script injection in order rejection email', async () => {
      process.env.SMTP_HOST = 'smtp.example.com';
      process.env.SMTP_USER = 'user';
      process.env.SMTP_PASS = 'pass';
      service = new MailService();

      await service.sendOrderRejectionEmail('client@test.com', {
        orderId: 99,
        companyName: '<script>alert("company")</script>',
        rejectionReason: 'Reason with <img src=x onerror=alert(1)> & quotes "test"',
        pickupLocation: '<b onmouseover=alert(1)>Pickup</b>',
        dropLocation: '<iframe src="evil.com"></iframe>',
        requestedDate: '2026-10-26',
        requestedTime: '10:00',
        vehicleType: '<script>evil()</script>',
      });

      const mailOptions = mockTransporter.sendMail.mock.calls[0][0];
      expect(mailOptions.html).not.toContain('<script>');
      expect(mailOptions.html).not.toContain('<img src=x');
      expect(mailOptions.html).not.toContain('<iframe');
      expect(mailOptions.html).not.toContain('<b onmouseover');
      expect(mailOptions.html).toContain('&lt;script&gt;alert(&quot;company&quot;)&lt;/script&gt;');
      expect(mailOptions.html).toContain('&lt;img src=x onerror=alert(1)&gt; &amp; quotes &quot;test&quot;');
      expect(mailOptions.html).toContain('&lt;b onmouseover=alert(1)&gt;Pickup&lt;/b&gt;');
      expect(mailOptions.html).toContain('&lt;iframe src=&quot;evil.com&quot;&gt;&lt;/iframe&gt;');
    });

    it('escapes user inputs to prevent HTML injection in order acceptance email', async () => {
      process.env.SMTP_HOST = 'smtp.example.com';
      process.env.SMTP_USER = 'user';
      process.env.SMTP_PASS = 'pass';
      service = new MailService();

      await service.sendOrderAcceptanceEmail('client@test.com', {
        orderId: 100,
        tripId: 200,
        companyName: 'Acme <Corp> & Co',
        pickupLocation: 'Zone <A> "Warehouse"',
        dropLocation: 'Zone <B> \'Depot\'',
        requestedDate: '2026-10-26',
        requestedTime: '10:00',
        tripAmount: 1500,
      });

      const mailOptions = mockTransporter.sendMail.mock.calls[0][0];
      expect(mailOptions.html).not.toContain('Zone <A>');
      expect(mailOptions.html).not.toContain('Zone <B>');
      expect(mailOptions.html).toContain('Acme &lt;Corp&gt; &amp; Co');
      expect(mailOptions.html).toContain('Zone &lt;A&gt; &quot;Warehouse&quot;');
      expect(mailOptions.html).toContain('Zone &lt;B&gt; &#39;Depot&#39;');
    });

    it('sends order acceptance email with trip details', async () => {
      process.env.SMTP_HOST = 'smtp.example.com';
      process.env.SMTP_USER = 'user';
      process.env.SMTP_PASS = 'pass';
      service = new MailService();

      const ok = await service.sendOrderAcceptanceEmail('client@test.com', {
        orderId: 55,
        tripId: 88,
        companyName: 'Apex Logistics',
        pickupLocation: 'Zone A',
        dropLocation: 'Zone B',
        requestedDate: '2026-10-26',
        requestedTime: '10:00',
        tripAmount: 1500,
      });
      expect(ok).toBe(true);
      expect(mockTransporter.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'client@test.com',
          subject: expect.stringContaining('Order #55 Accepted'),
        }),
      );
    });

    it('sends company password reset OTP email via Nodemailer in Strict Mode', async () => {
      process.env.SMTP_HOST = 'smtp.example.com';
      process.env.SMTP_PORT = '587';
      process.env.SMTP_USER = 'user';
      process.env.SMTP_PASS = 'pass';
      process.env.SMTP_FROM = 'HireD Security <security@hired.com>';
      service = new MailService();

      const ok = await service.sendPasswordResetOtp('partner@apexlogistics.com', '654321', 'John Doe');
      expect(ok).toBe(true);
      expect(mockTransporter.sendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          from: 'HireD Security <security@hired.com>',
          to: 'partner@apexlogistics.com',
          subject: expect.stringContaining('Password Reset'),
          html: expect.stringContaining('654321'),
        }),
      );
    });

    it('logs critical alert and returns false when Nodemailer fails to dispatch OTP email', async () => {
      process.env.SMTP_HOST = 'smtp.example.com';
      process.env.SMTP_USER = 'user';
      process.env.SMTP_PASS = 'pass';
      mockTransporter.sendMail.mockRejectedValueOnce(new Error('550 User unknown or quota exceeded'));
      service = new MailService();

      const ok = await service.sendPasswordResetOtp('invalid@apexlogistics.com', '654321', 'John Doe');
      expect(ok).toBe(false);
    });

    it('reports accurate SMTP configuration parameters and missing list', () => {
      delete process.env.SMTP_HOST;
      delete process.env.SMTP_PORT;
      delete process.env.SMTP_USER;
      delete process.env.SMTP_PASS;
      delete process.env.SMTP_FROM;
      service = new MailService();

      const status = service.getSmtpConfigStatus();
      expect(status.configured).toBe(false);
      expect(status.missing).toEqual(
        expect.arrayContaining(['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM']),
      );
      expect(service.isSmtpConfigured()).toBe(false);
    });
  });
});
