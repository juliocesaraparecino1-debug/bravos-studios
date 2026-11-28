// POST /api/gemini  { "prompt": "texto" }
// Só para quem está logado (token do Supabase). A chave do Gemini fica na
// variável de ambiente GEMINI_API_KEY da Netlify e nunca vai para o navegador.
//
// Variáveis na Netlify:
//   GEMINI_API_KEY     chave da API do Google AI Studio (marcar como secreta)
//   GEMINI_MODEL       opcional; padrão gemini-2.5-flash
//   SUPABASE_URL, SUPABASE_ANON_KEY   as mesmas do checkout

export const config = { path: '/api/gemini' };

const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});

export async function usuarioDoToken(token, env = process.env, f = fetch) {
  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return { erro: [503, 'Login ainda não configurado no servidor.'] };
  if (!token) return { erro: [401, 'Entre na sua conta para usar este recurso.'] };
  const r = await f(env.SUPABASE_URL.replace(/\/$/, '') + '/auth/v1/user', { headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token } });
  if (!r.ok) return { erro: [401, 'Sua sessão expirou. Entre de novo.'] };
  const u = await r.json().catch(() => null);
  return u && u.id ? { usuario: { id: u.id, email: u.email } } : { erro: [401, 'Sua sessão expirou. Entre de novo.'] };
}

export async function chamarGemini(prompt, env = process.env, f = fetch) {
  const modelo = env.GEMINI_MODEL || 'gemini-2.5-flash';
  const r = await f(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelo)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }] })
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    console.error('Gemini', r.status, d.error && d.error.message);
    return { erro: [502, 'O Gemini não respondeu agora. Tente de novo em instantes.'] };
  }
  const texto = (d.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
  return { texto, modelo };
}

export async function handler(req, env = process.env, f = fetch) {
  if (req.method !== 'POST') return json(405, { erro: 'Use POST.' });
  if (!env.GEMINI_API_KEY) return json(503, { erro: 'Gemini ainda não configurado no servidor.' });
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const a = await usuarioDoToken(token, env, f);
  if (a.erro) return json(a.erro[0], { erro: a.erro[1] });
  let corpo; try { corpo = await req.json(); } catch { return json(400, { erro: 'Pedido inválido.' }); }
  const prompt = String(corpo.prompt || '').trim();
  if (!prompt) return json(400, { erro: 'Escreva o que você quer pedir.' });
  if (prompt.length > 4000) return json(413, { erro: 'Texto longo demais (máximo 4.000 caracteres).' });
  const g = await chamarGemini(prompt, env, f);
  if (g.erro) return json(g.erro[0], { erro: g.erro[1] });
  return json(200, g);
}

export default (req) => handler(req);
