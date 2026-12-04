// Claude API 중계 함수 — API 키는 Vercel 환경변수에만 보관되고 브라우저로 나가지 않습니다.
import crypto from 'node:crypto';

const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5';
const IMG_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

const sameCode = (a, b) => {
  const h = (s) => crypto.createHash('sha256').update(String(s)).digest();
  return crypto.timingSafeEqual(h(a), h(b));
};

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST 요청만 허용됩니다' });

  const apiKey = process.env.ANTHROPIC_API_KEY;
  const appCode = process.env.APP_PASSWORD;
  if (!apiKey || !appCode) {
    return res.status(500).json({ error: '서버 설정 필요: Vercel 환경변수 ANTHROPIC_API_KEY와 APP_PASSWORD를 등록한 뒤 다시 배포하세요' });
  }
  if (!sameCode(req.headers['x-app-key'] || '', appCode)) {
    return res.status(401).json({ error: '사내 접속 코드가 맞지 않습니다' });
  }

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = null; } }
  const { messages, images = [] } = body || {};

  // 입력 검증
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > 6) {
    return res.status(400).json({ error: 'messages 형식이 올바르지 않습니다' });
  }
  for (const m of messages) {
    if (!['user', 'assistant'].includes(m?.role) || typeof m.content !== 'string' || m.content.length > 20000) {
      return res.status(400).json({ error: 'messages 내용이 올바르지 않습니다' });
    }
  }
  if (messages[messages.length - 1].role !== 'user') return res.status(400).json({ error: '마지막 메시지는 user여야 합니다' });
  if (!Array.isArray(images) || images.length > 20) return res.status(400).json({ error: '이미지는 20장까지 보낼 수 있습니다' });
  for (const im of images) {
    if (!IMG_TYPES.has(im?.media_type) || typeof im.data !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(im.data)) {
      return res.status(400).json({ error: '지원하지 않는 이미지 형식입니다' });
    }
  }

  // 이미지는 첫 user 메시지에 붙임
  const firstUser = messages.findIndex((m) => m.role === 'user');
  const payload = messages.map((m, i) =>
    i === firstUser && images.length
      ? { role: 'user', content: [...images.map((im) => ({ type: 'image', source: { type: 'base64', media_type: im.media_type, data: im.data } })), { type: 'text', text: m.content }] }
      : { role: m.role, content: m.content }
  );

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: MODEL, max_tokens: 3000, messages: payload }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = j?.error?.message ? String(j.error.message).slice(0, 200) : '';
      return res.status(r.status === 429 ? 429 : 502).json({ error: `Claude API 오류 ${r.status}${msg ? ': ' + msg : ''}` });
    }
    const text = (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
    return res.status(200).json({ text, truncated: j.stop_reason === 'max_tokens' });
  } catch (e) {
    return res.status(502).json({ error: 'Claude API에 연결하지 못했습니다' });
  }
}
