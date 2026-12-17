import test from 'node:test';
import assert from 'node:assert/strict';
import { POST } from '../api/bug-report.js';

test('bug reports validate input, send fixed recipient and JPEG attachment, handle provider errors', async () => {
  const originalFetch = globalThis.fetch;
  const oldKey = process.env.RESEND_API_KEY;
  const oldFrom = process.env.AQUARIA_REPORT_FROM;
  process.env.RESEND_API_KEY = 'test-key';
  process.env.AQUARIA_REPORT_FROM = 'Aquaria <test@example.com>';
  let payload, calls = 0;
  globalThis.fetch = async (url, options) => {
    assert.equal(url, 'https://api.resend.com/emails');
    payload = JSON.parse(options.body);
    return new Response(null, { status: ++calls === 1 ? 200 : 500 });
  };
  const request = (data, origin = 'https://aquaria.example') => new Request('https://aquaria.example/api/bug-report', {
    method: 'POST', headers: { origin, 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  });
  const report = { description: 'A bug', screenshot: 'data:image/jpeg;base64,/9j/AAAA', to: 'bad@example.com' };
  try {
    assert.equal((await POST(request(report, 'https://evil.example'))).status, 403);
    assert.equal((await POST(request({ ...report, description: ' ' }))).status, 400);
    assert.equal((await POST(request({ ...report, screenshot: 'not an image' }))).status, 400);
    assert.equal((await POST(request(report))).status, 204);
    assert.deepEqual(payload.to, ['aquaria@johnvitor.com']);
    assert.equal(payload.attachments[0].content, '/9j/AAAA');
    assert.equal((await POST(request(report))).status, 502);
    delete process.env.RESEND_API_KEY;
    assert.equal((await POST(request(report))).status, 503);
  } finally {
    globalThis.fetch = originalFetch;
    if (oldKey === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = oldKey;
    if (oldFrom === undefined) delete process.env.AQUARIA_REPORT_FROM; else process.env.AQUARIA_REPORT_FROM = oldFrom;
  }
});
