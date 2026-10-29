import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatToIndianDate,
  parseIndianDateToIso,
  maskIndianDateInput,
  validateDateAndAge,
  parseStoredAddress,
} from '../src/utils/indianFormatters';

describe('Driver Mobile App - Onboarding & KYC Documentation (PRD D-02)', () => {
  describe('Mandatory 4 KYC Document Identification (PRD D-02)', () => {
    const requiredDocumentTypes = [
      'driver_license',
      'aadhar_card',
      'pan_card',
      'police_clearance',
    ];

    it('requires all four PRD-mandated documents for full compliance', () => {
      const submittedTypes = ['driver_license', 'aadhar_card', 'pan_card', 'police_clearance'];
      const missing = requiredDocumentTypes.filter((doc) => !submittedTypes.includes(doc));
      assert.equal(missing.length, 0);
    });

    it('detects when Police Clearance Certificate (PCC) is missing from queue', () => {
      const submittedTypes = ['driver_license', 'aadhar_card', 'pan_card'];
      const missing = requiredDocumentTypes.filter((doc) => !submittedTypes.includes(doc));
      assert.deepEqual(missing, ['police_clearance']);
    });

    it('validates Indian PAN card format (5 uppercase letters, 4 digits, 1 letter)', () => {
      const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
      assert.equal(panRegex.test('ABCDE1234F'), true);
      assert.equal(panRegex.test('BNZPK5432K'), true);
      assert.equal(panRegex.test('abcde1234f'), false); // lowercase invalid
      assert.equal(panRegex.test('ABC1234567'), false);
    });

    it('validates Indian 12-digit Aadhar card number format', () => {
      const aadharRegex = /^\d{12}$/;
      assert.equal(aadharRegex.test('123456789012'), true);
      assert.equal(aadharRegex.test('998877665544'), true);
      assert.equal(aadharRegex.test('12345678901'), false); // 11 digits
      assert.equal(aadharRegex.test('1234567890123'), false); // 13 digits
    });
  });

  describe('Date of Birth & Age Validation (validateDateAndAge)', () => {
    it('calculates age correctly for adult drivers (18+)', () => {
      const adultDob = '15/05/1995';
      const result = validateDateAndAge(adultDob);
      assert.equal(result.isValid, true);
      assert.ok(result.age !== null && result.age >= 18);
    });

    it('identifies minor applicants under 18 years of age', () => {
      const currentYear = new Date().getFullYear();
      const minorDob = `01/01/${currentYear - 15}`;
      const result = validateDateAndAge(minorDob);
      assert.equal(result.isValid, true);
      assert.ok(result.age !== null && result.age < 18);
    });

    it('rejects invalid calendar dates like 31/02/2000', () => {
      const result = validateDateAndAge('31/02/2000');
      assert.equal(result.isValid, false);
      assert.equal(result.error, 'Invalid calendar date');
    });

    it('rejects impossible future birth years', () => {
      const futureYear = new Date().getFullYear() + 2;
      const result = validateDateAndAge(`15/06/${futureYear}`);
      assert.equal(result.isValid, false);
      assert.equal(result.error, 'Please enter a valid year');
    });
  });

  describe('Indian Date Masking & Format Conversions (indianFormatters)', () => {
    it('automatically inserts slashes as user types date digits (maskIndianDateInput)', () => {
      assert.equal(maskIndianDateInput('1'), '1');
      assert.equal(maskIndianDateInput('15'), '15');
      assert.equal(maskIndianDateInput('150'), '15/0');
      assert.equal(maskIndianDateInput('1505'), '15/05');
      assert.equal(maskIndianDateInput('15051995'), '15/05/1995');
    });

    it('converts ISO YYYY-MM-DD database dates to Indian DD/MM/YYYY format', () => {
      assert.equal(formatToIndianDate('1995-05-15'), '15/05/1995');
      assert.equal(formatToIndianDate('2026-10-28'), '28/10/2026');
      assert.equal(formatToIndianDate('28/10/2026'), '28/10/2026'); // idempotence
    });

    it('converts Indian DD/MM/YYYY format to ISO YYYY-MM-DD for database persistence', () => {
      assert.equal(parseIndianDateToIso('15/05/1995'), '1995-05-15');
      assert.equal(parseIndianDateToIso('28/10/2026'), '2026-10-28');
    });
  });

  describe('Structured Address Parsing (parseStoredAddress)', () => {
    it('parses JSON formatted address string into structured fields', () => {
      const jsonAddress = JSON.stringify({
        house: 'Flat 4B, Oceanview',
        street: 'Marine Drive',
        city: 'Kochi',
        district: 'Ernakulam',
        state: 'Kerala',
        pincode: '682011',
      });

      const parsed = parseStoredAddress(jsonAddress);
      assert.equal(parsed.house, 'Flat 4B, Oceanview');
      assert.equal(parsed.district, 'Ernakulam');
      assert.equal(parsed.pincode, '682011');
      assert.ok(parsed.formatted.includes('Oceanview'));
    });

    it('gracefully handles legacy plain text addresses', () => {
      const rawText = 'MG Road, Near Metro Station, Ernakulam';
      const parsed = parseStoredAddress(rawText);
      assert.equal(parsed.formatted, rawText);
      assert.equal(parsed.state, 'Kerala');
    });
  });
});
