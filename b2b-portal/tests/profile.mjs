import assert from 'node:assert/strict';
import { createServer } from 'vite';

// Exercise the real profile service with in-memory responses, without live writes.
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });
try {
  const { api, setAccessToken } = await server.ssrLoadModule('/src/services/api.ts');
  const { companyProfileService, canAccessCompanyProfile } = await server.ssrLoadModule('/src/features/profile/services/companyProfile.service.ts');
  const { companyDocumentsService } = await server.ssrLoadModule('/src/features/profile/services/companyDocuments.service.ts');
  const { profileSchema } = await server.ssrLoadModule('/src/features/profile/profile.schema.ts');
  const { errorMessage } = await server.ssrLoadModule('/src/utils/errors.ts');
  const user = { id: 12, name: 'Company user', email: 'user@example.com', role: 'partner', company_id: 7 };
  const profile = {
    id: 7, name: 'Example Logistics', contact_name: 'Asha Rao', phone: '+91 98765 43210',
    email: 'contact@example.com', address: '42 Market Road', status: 'active',
  };
  const values = { name: profile.name, contact_name: profile.contact_name, phone: profile.phone, address: profile.address };
  const changed = { ...values, name: 'Updated Logistics' };
  const requests = [];
  let response = { success: true, data: profile };
  let failure;
  setAccessToken('profile-test-token');
  api.defaults.adapter = async config => {
    requests.push(config);
    assert.equal(config.url, '/company/profile', 'Every request must use the current-company endpoint');
    assert.equal(config.headers.Authorization, 'Bearer profile-test-token');
    if (failure) throw failure;
    return { config, status: 200, statusText: 'OK', headers: {}, data: response };
  };

  assert.equal(canAccessCompanyProfile(user), true);
  assert.equal(canAccessCompanyProfile(null), false);
  for (const invalid of [
    { ...user, role: 'admin' }, { ...user, company_id: undefined },
    { ...user, company_id: 0 }, { ...user, company_id: 1.5 }, { ...user, company_id: '7' },
  ]) {
    assert.equal(canAccessCompanyProfile(invalid), false);
    await assert.rejects(() => companyProfileService.get(invalid), /company account/);
    await assert.rejects(() => companyProfileService.update(invalid, changed, profile), /company account/);
  }
  await assert.rejects(() => companyProfileService.update(user, changed, { ...profile, id: 8 }), /own company/);
  await assert.rejects(() => companyProfileService.update(user, { ...values, name: ' ' }, profile));
  assert.equal(await companyProfileService.update(user, values, profile), profile);
  assert.equal(requests.length, 0, 'Unauthorized, invalid and unchanged updates must never reach the API');

  const controller = new AbortController();
  assert.deepEqual(await companyProfileService.get(user, controller.signal), profile);
  assert.equal(requests.at(-1).method, 'get');
  assert.equal(requests.at(-1).signal, controller.signal);
  assert.equal(requests.at(-1).params, undefined, 'A company ID must not be sent in query parameters');

  response = { success: true, data: { ...profile, name: changed.name } };
  assert.deepEqual(await companyProfileService.update(user, {
    ...changed, name: `  ${changed.name}  `, id: 88, company_id: 88, email: 'other@example.com', status: 'inactive',
  }, profile), response.data);
  assert.equal(requests.at(-1).method, 'patch');
  assert.deepEqual(JSON.parse(requests.at(-1).data), { name: changed.name }, 'Only changed editable values may be sent');

  response = { success: true, data: null };
  assert.equal(await companyProfileService.get(user), null);
  await assert.rejects(() => companyProfileService.update(user, changed, profile), /missing/);
  for (const malformed of [null, { success: false, data: profile }, { success: true, data: { ...profile, phone: 123 } }]) {
    response = malformed;
    await assert.rejects(() => companyProfileService.get(user), /invalid/);
    await assert.rejects(() => companyProfileService.update(user, changed, profile), /invalid/);
  }
  response = { success: true, data: { ...profile, id: 8 } };
  await assert.rejects(() => companyProfileService.get(user), /does not belong/);
  await assert.rejects(() => companyProfileService.update(user, changed, profile), /does not belong/);
  response = { success: true, data: { id: profile.id, name: profile.name } };
  assert.deepEqual(await companyProfileService.get(user), {
    id: profile.id, name: profile.name, contact_name: null, phone: null, email: null, address: null, status: null,
  });

  const schema = profileSchema(profile);
  assert.deepEqual(schema.parse({ ...values, name: ` ${values.name} `, address: ` ${values.address} ` }), values);
  assert.equal(schema.safeParse({ ...values, name: 'x'.repeat(255), contact_name: 'x'.repeat(255) }).success, true);
  for (const invalid of [
    { name: ' ' }, { name: 'x'.repeat(256) }, { contact_name: 'x'.repeat(256) },
    { phone: '1234567'.padEnd(51, '-') }, { phone: '123456' }, { phone: '1'.repeat(16) }, { phone: '1234567ext' },
  ]) assert.equal(schema.safeParse({ ...values, ...invalid }).success, false);
  assert.equal(schema.safeParse({ ...values, phone: '+91 (987) 654-3210' }).success, true);
  for (const field of ['contact_name', 'phone', 'address']) {
    const parsed = schema.safeParse({ ...values, [field]: '  ' });
    assert.equal(parsed.success, false);
    assert.ok(parsed.error.issues.some(issue => issue.path[0] === field && issue.message.includes('cannot be cleared')));
  }
  const emptyProfile = { ...profile, contact_name: null, phone: null, address: null };
  const emptyValues = { name: profile.name, contact_name: '', phone: '', address: '' };
  assert.deepEqual(profileSchema(emptyProfile).parse(emptyValues), emptyValues);

  const missing = { isAxiosError: true, response: { status: 404, data: { error: { message: 'Company not found' } } } };
  failure = missing;
  await assert.rejects(() => companyProfileService.get(user), error => error === missing);
  const denied = { isAxiosError: true, response: { status: 403, data: { error: { message: 'Access denied' } } } };
  failure = denied;
  await assert.rejects(() => companyProfileService.update(user, changed, profile), error => error === denied);
  assert.equal(errorMessage(denied), 'Access denied');
  failure = new Error('Connection interrupted');
  await assert.rejects(() => companyProfileService.get(user), /Connection interrupted/);

  // Exercise companyDocumentsService upload and error handling contracts
  let docCalls = [];
  api.defaults.adapter = async config => {
    docCalls.push(config);
    if (config.url === '/company/documents' && config.method === 'post') {
      return { config, status: 201, statusText: 'Created', headers: {}, data: { success: true, data: { id: 1, document_type: 'incorporation_certificate' } } };
    }
    throw new Error('Unexpected URL: ' + config.url);
  };
  const mockFile = new Blob(['%PDF-1.4 test content'], { type: 'application/pdf' });
  mockFile.name = 'cert.pdf';
  const uploadedDoc = await companyDocumentsService.uploadDocument(mockFile, 'incorporation_certificate', '2029-12-31', 'Notes', 12);
  assert.equal(uploadedDoc.id, 1);
  assert.equal(docCalls[0].url, '/company/documents');

  // Verify that a 400 Bad Request on /company/documents is directly thrown and NOT retried against /companies/12/documents
  docCalls = [];
  api.defaults.adapter = async config => {
    docCalls.push(config);
    if (config.url === '/company/documents') {
      const err = new Error('MIME mismatch');
      err.response = { status: 400, data: { message: 'File MIME type does not match the file content' } };
      throw err;
    }
    throw new Error('Fallback should not have been called');
  };
  await assert.rejects(
    () => companyDocumentsService.uploadDocument(mockFile, 'incorporation_certificate', undefined, undefined, 12),
    err => err.response?.status === 400 && err.response?.data?.message.includes('MIME type')
  );
  assert.equal(docCalls.length, 1, '400 Bad Request must NOT trigger admin fallback');

  console.log('PASS: profile ownership guards, authenticated GET/PATCH contracts, editable payload allowlist, response validation, field validation and API errors.');
} finally {
  await server.close();
}
