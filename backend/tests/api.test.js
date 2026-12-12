const { test, before, after } = require('node:test');
const assert = require('node:assert');
const { connectDB, disconnectDB } = require('../src/config/db');
const { createApp } = require('../src/app');
const { bootstrap } = require('../src/bootstrap');
const { sampleData } = require('../src/services/sample');
const { docTypes } = require('../src/config/docTypes');
const pdf = require('../src/services/pdf');

let server, base, token;
const api = async (method, url, body) => {
  const r = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const ct = r.headers.get('content-type') || '';
  return { status: r.status, body: ct.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer()), headers: r.headers };
};

before(async () => {
  process.env.NODE_ENV = 'test';
  await connectDB(); await bootstrap();
  server = createApp().listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server.close(); await pdf.closeBrowser(); await disconnectDB(); });

test('rejects unauthenticated access', async () => {
  assert.strictEqual((await api('GET', '/api/documents')).status, 401);
});

test('rejects wrong password and accepts the admin', async () => {
  assert.strictEqual((await api('POST', '/api/auth/login', { email: 'admin@neuronix.local', password: 'nope' })).status, 401);
  const r = await api('POST', '/api/auth/login', { email: 'admin@neuronix.local', password: 'ChangeMe@12345' });
  assert.strictEqual(r.status, 200);
  token = r.body.token;
});

test('validation errors are reported per field', async () => {
  const r = await api('POST', '/api/documents', { category: 'quotation', data: {} });
  assert.strictEqual(r.status, 422);
  assert.ok(r.body.fields.clientName);
});

for (const def of Object.values(docTypes)) {
  test(`full workflow: ${def.key}`, async () => {
    const data = sampleData(def); delete data.documentNumber;
    if (def.key === 'internshipCertificate') delete data.verificationId;
    const tpls = (await api('GET', `/api/templates?category=${def.key}`)).body;
    assert.ok(tpls.length >= 1);
    const pv = await api('POST', '/api/documents/preview', { category: def.key, data, templateId: tpls[0]._id });
    assert.strictEqual(pv.status, 200, JSON.stringify(pv.body));
    assert.ok(pv.body.html.includes('<html'));
    const c = await api('POST', '/api/documents', { category: def.key, data, templateId: tpls[0]._id, generate: true });
    assert.strictEqual(c.status, 201, JSON.stringify(c.body));
    assert.strictEqual(c.body.status, 'Generated');
    const dl = await api('GET', `/api/documents/${c.body._id}/download?format=pdf`);
    assert.strictEqual(dl.status, 200);
    assert.strictEqual(dl.body.slice(0, 4).toString(), '%PDF');
    const dx = await api('GET', `/api/documents/${c.body._id}/download?format=docx`);
    assert.strictEqual(dx.status, 200);
    assert.strictEqual(dx.body.slice(0, 2).toString(), 'PK');
    if (def.key === 'internshipCertificate') {
      const v = await fetch(`${base}/api/verify/${c.body.verificationId}`);
      assert.strictEqual(v.status, 200);
    }
  });
}

test('list, search, status, edit and delete', async () => {
  const list = await api('GET', '/api/documents?q=Sample');
  assert.ok(list.body.total >= 5);
  const id = list.body.items[0]._id;
  assert.strictEqual((await api('PATCH', `/api/documents/${id}/status`, { status: 'Issued' })).status, 200);
  const dash = await api('GET', '/api/dashboard');
  assert.ok(dash.body.total >= 5);
  assert.strictEqual((await api('DELETE', `/api/documents/${id}`)).status, 200);
  assert.strictEqual((await api('GET', `/api/documents/${id}`)).status, 404);
});

test('project billing: advance, instalments and balance', async () => {
  token = token || (await api('POST', '/api/auth/login', { email: 'admin@neuronix.local', password: 'ChangeMe@12345' })).body.token;
  assert.strictEqual((await api('POST', '/api/projects', { name: 'X', clientName: 'Y', totalAmount: 0 })).status, 400);
  assert.strictEqual((await api('POST', '/api/projects', { name: 'X', clientName: 'Y', totalAmount: 1000, advanceAmount: 2000 })).status, 400);
  const c = await api('POST', '/api/projects', { name: 'Website', clientName: 'Acme', totalAmount: 50000, advanceAmount: 20000 });
  assert.strictEqual(c.status, 201);
  const id = c.body._id;
  assert.strictEqual(c.body.balance, 50000);
  assert.strictEqual(c.body.paymentStatus, 'Unpaid');
  let r = await api('POST', `/api/projects/${id}/payments`, { amount: 20000, date: '2026-12-01' });
  assert.strictEqual(r.status, 201);
  assert.strictEqual(r.body.payments[0].type, 'Advance');
  assert.strictEqual(r.body.balance, 30000);
  assert.strictEqual(r.body.advanceRemaining, 0);
  assert.strictEqual(r.body.paymentStatus, 'Partially paid');
  assert.strictEqual((await api('POST', `/api/projects/${id}/payments`, { amount: 30000.01 })).status, 400);   // overpayment
  assert.strictEqual((await api('PUT', `/api/projects/${id}`, { totalAmount: 10000 })).status, 400);          // below received
  r = await api('POST', `/api/projects/${id}/payments`, { amount: 30000, type: 'Final' });
  assert.strictEqual(r.body.paymentStatus, 'Paid');
  assert.strictEqual(r.body.balance, 0);
  const s = (await api('GET', '/api/projects/summary')).body;
  assert.ok(s.received >= 50000);
  r = await api('DELETE', `/api/projects/${id}/payments/${r.body.payments[0]._id}`);
  assert.strictEqual(r.body.balance, 30000);
  assert.strictEqual((await api('DELETE', `/api/projects/${id}`)).status, 200);
  assert.strictEqual((await api('GET', `/api/projects/${id}`)).status, 404);
});
