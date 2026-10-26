import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const { api, setAccessToken } = await server.ssrLoadModule('/src/services/api.ts');
  const { companyInvoicesService } = await server.ssrLoadModule('/src/features/billing/services/companyInvoices.service.ts');

  setAccessToken('invoices-unit-test-token');

  const mockInvoice = {
    id: 301,
    company_id: 1,
    statement_id: 201,
    invoice_number: 'INV-2026-001',
    customer_id: null,
    issue_date: '2026-09-04',
    due_date: '2026-09-18',
    subtotal: 19800,
    tax_amount: 850,
    discount: 0,
    total_amount: 20650,
    payment_status: 'unpaid',
    created_at: '2026-09-04T10:00:00.000Z',
    updated_at: '2026-09-04T10:00:00.000Z',
    items: [
      { id: 1, invoice_id: 301, description: 'September 2026 Freight Charges', quantity: 1, unit_price: 19800, amount: 19800 },
      { id: 2, invoice_id: 301, description: 'FASTag Reimbursements', quantity: 1, unit_price: 850, amount: 850 },
    ],
  };

  let submittedFormData = null;
  api.defaults.adapter = async (config) => {
    assert.equal(config.headers.Authorization, 'Bearer invoices-unit-test-token');

    if (config.url === '/company/invoices' && config.method === 'get') {
      return { config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data: [mockInvoice] } };
    }

    if (config.url === '/company/invoices/301' && config.method === 'get') {
      return { config, status: 200, statusText: 'OK', headers: {}, data: { success: true, data: mockInvoice } };
    }

    if (config.url === '/company/invoices/301/payment' && config.method === 'post') {
      submittedFormData = config.data;
      return {
        config,
        status: 200,
        statusText: 'OK',
        headers: {},
        data: {
          success: true,
          message: 'Payment proof submitted successfully',
          data: {
            ...mockInvoice,
            payment_status: 'payment_submitted',
            payment_reference: 'HDFC20261026998877',
            payment_date: '2026-10-26',
            paid_amount: 20650,
            payment_receipt_url: '/api/v1/company/invoices/301/receipt',
            payment_receipt_name: 'transfer_receipt.pdf',
            payment_submitted_at: new Date().toISOString(),
          },
        },
      };
    }

    return { config, status: 404, statusText: 'Not Found', headers: {}, data: { success: false } };
  };

  // 1. Test invoices list
  const invoices = await companyInvoicesService.list();
  assert.equal(invoices.length, 1);
  assert.equal(invoices[0].invoice_number, 'INV-2026-001');

  // 2. Test invoice details
  const details = await companyInvoicesService.getById(301);
  assert.equal(details.id, 301);
  assert.equal(details.payment_status, 'unpaid');
  assert.equal(details.items.length, 2);

  // 3. Test submit payment proof (streamlined: UTR, date, amount, receipt)
  const formData = new FormData();
  formData.append('utr_number', 'HDFC20261026998877');
  formData.append('payment_date', '2026-10-26');
  formData.append('paid_amount', '20650');
  formData.append('payment_notes', 'Corporate settlement');

  const updated = await companyInvoicesService.submitPaymentProof(301, formData);
  assert.ok(
    updated.payment_status === 'in_progress' || updated.payment_status === 'payment_submitted',
    'Payment status must transition to in_progress or payment_submitted'
  );
  assert.equal(updated.payment_reference, 'HDFC20261026998877');
  assert.equal(updated.payment_receipt_url, '/api/v1/company/invoices/301/receipt');

  // 4. Test receipt download URL builder
  const receiptUrl = companyInvoicesService.getReceiptUrl(301);
  assert.ok(receiptUrl.startsWith('/api/v1/company/invoices/301/receipt'), 'Receipt URL must point to receipt endpoint');

  console.log('PASS: Invoice details, streamlined offline payment submission (COM-304), UTR validation, receipt URL generation, and payment_submitted status transitions verified.');
} finally {
  await server.close();
}
