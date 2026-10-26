import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createCompanySchema, updateCompanySchema } from './validation/company.schema';

describe('Company Validation & Password Generation Tests (Issue #53)', () => {
  const baseValidPayload = {
    name: 'BROCOS',
    contact_name: 'Fayiz OK',
    email: 'fayizshukoor@gmail.com',
    phone: '+91 9645096746',
    password: 'Brocos@2026',
    address: 'Kochi, Kerala',
    driver_share_percent: 30,
    platform_share_percent: 70,
  };

  describe('Phone Number Validation in createCompanySchema', () => {
    it('accepts valid 10-digit Indian number with "+91 " prefix (with space)', () => {
      const result = createCompanySchema.safeParse({
        ...baseValidPayload,
        phone: '+91 9645096746',
      });
      assert.equal(result.success, true);
    });

    it('accepts valid 10-digit Indian number with "+91" prefix (without space)', () => {
      const result = createCompanySchema.safeParse({
        ...baseValidPayload,
        phone: '+919645096746',
      });
      assert.equal(result.success, true);
    });

    it('accepts valid 10-digit Indian number with "91" prefix', () => {
      const result = createCompanySchema.safeParse({
        ...baseValidPayload,
        phone: '919645096746',
      });
      assert.equal(result.success, true);
    });

    it('accepts valid 10-digit Indian number without country prefix starting with 6, 7, 8, 9', () => {
      for (const firstDigit of ['6', '7', '8', '9']) {
        const phone = `${firstDigit}123456789`;
        const result = createCompanySchema.safeParse({
          ...baseValidPayload,
          phone,
        });
        assert.equal(result.success, true, `Expected ${phone} to pass validation`);
      }
    });

    it('rejects phone numbers starting with invalid digits (1-5)', () => {
      for (const firstDigit of ['1', '2', '3', '4', '5']) {
        const phone = `+91 ${firstDigit}123456789`;
        const result = createCompanySchema.safeParse({
          ...baseValidPayload,
          phone,
        });
        assert.equal(result.success, false);
        if (!result.success) {
          assert.match(
            result.error.issues[0].message,
            /Please enter a valid 10-digit Indian phone number starting with 6, 7, 8, or 9/
          );
        }
      }
    });

    it('rejects phone numbers with fewer than 10 digits', () => {
      const result = createCompanySchema.safeParse({
        ...baseValidPayload,
        phone: '+91 964509674', // 9 digits
      });
      assert.equal(result.success, false);
    });

    it('rejects phone numbers with more than 10 digits', () => {
      const result = createCompanySchema.safeParse({
        ...baseValidPayload,
        phone: '+91 96450967460', // 11 digits
      });
      assert.equal(result.success, false);
    });
  });

  describe('Phone Number Validation in updateCompanySchema', () => {
    it('accepts valid 10-digit Indian number with "+91 " prefix in update schema', () => {
      const result = updateCompanySchema.safeParse({
        name: 'BROCOS',
        contact_name: 'Fayiz OK',
        email: 'fayizshukoor@gmail.com',
        phone: '+91 9645096746',
        driver_share_percent: 30,
        platform_share_percent: 70,
      });
      assert.equal(result.success, true);
    });

    it('rejects invalid phone number in update schema', () => {
      const result = updateCompanySchema.safeParse({
        name: 'BROCOS',
        contact_name: 'Fayiz OK',
        email: 'fayizshukoor@gmail.com',
        phone: '+91 5645096746',
      });
      assert.equal(result.success, false);
    });
  });

  describe('Readable Company Password Validation', () => {
    it('validates readable company-themed passwords like Brocos@2026', () => {
      const result = createCompanySchema.safeParse({
        ...baseValidPayload,
        password: 'Brocos@2026',
      });
      assert.equal(result.success, true);
    });

    it('rejects password shorter than 8 characters', () => {
      const result = createCompanySchema.safeParse({
        ...baseValidPayload,
        password: 'Bro@26', // 6 chars
      });
      assert.equal(result.success, false);
    });

    it('rejects password without numbers', () => {
      const result = createCompanySchema.safeParse({
        ...baseValidPayload,
        password: 'BrocosCompany@',
      });
      assert.equal(result.success, false);
    });

    it('rejects password without letters', () => {
      const result = createCompanySchema.safeParse({
        ...baseValidPayload,
        password: '123456789@',
      });
      assert.equal(result.success, false);
    });
  });
});
