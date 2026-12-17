const recipient = 'aquaria@johnvitor.com';
const maxBody = 1500000;
const attempts = new Map();
const windowMs = 10 * 60 * 1000;
const reply = (status) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

async function readBounded(request) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error('Missing body');
  const decoder = new TextDecoder();
  let body = '', bytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > maxBody) { await reader.cancel(); throw new Error('Body too large'); }
    body += decoder.decode(value, { stream: true });
  }
  return JSON.parse(body + decoder.decode());
}

export async function POST(request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) return reply(403);
  if (!/^application\/json(?:;|$)/i.test(request.headers.get('content-type') ?? '')) return reply(415);
  const key = process.env.RESEND_API_KEY;
  const from = process.env.AQUARIA_REPORT_FROM;
  if (!key || !from) return reply(503);
  let description, screenshot;
  try { ({ description, screenshot } = await readBounded(request)); }
  catch { return reply(400); }
  if (typeof description !== 'string' || !description.trim() || description.length > 2000 ||
      typeof screenshot !== 'string' || !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(screenshot)) return reply(400);
  // Best-effort per-instance throttling; a provider quota is the final backstop.
  const now = Date.now();
  for (const [ip, attempt] of attempts) if (attempt.until <= now) attempts.delete(ip);
  const ip = request.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim() || 'unknown';
  const attempt = attempts.get(ip) ?? { count: 0, until: now + windowMs };
  if (attempt.count >= 3 || attempts.size >= 10000) return reply(429);
  attempt.count++;
  attempts.set(ip, attempt);
  try {
    const result = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from, to: [recipient], subject: 'Aquaria — Bug report',
        text: description.trim(),
        attachments: [{ filename: 'aquaria-bug.jpg', content: screenshot.slice('data:image/jpeg;base64,'.length) }],
      }),
      signal: AbortSignal.timeout(12000),
    });
    return reply(result.ok ? 204 : 502);
  } catch { return reply(502); }
}
