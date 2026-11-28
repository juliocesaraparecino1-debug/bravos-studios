// POST /.netlify/functions/checkout
// 1) confere o login (token do Supabase)
// 2) recalcula o total a partir do catálogo (o preço enviado pelo navegador é ignorado)
// 3) cria/acha o cliente e a cobrança no Asaas e devolve o link da fatura
//
// Variáveis de ambiente na Netlify:
//   ASAAS_API_KEY      chave da API do Asaas (sandbox ou produção)
//   ASAAS_BASE_URL     opcional; padrão https://api-sandbox.asaas.com/v3
//                      (produção: https://api.asaas.com/v3)
//   SUPABASE_URL       mesma URL de js/config.js
//   SUPABASE_ANON_KEY  mesma chave anon de js/config.js
import catalogo from '../../site/data/produtos.json';

const PRODUTOS = Object.fromEntries(catalogo.produtos.map(p => [p.id, p]));
const FORMAS = new Set(['PIX', 'CREDIT_CARD', 'BOLETO', 'UNDEFINED']);
const PG = catalogo.pagamento || { parcelasMax: 1, parcelaMinima: 1 };
export function parcelasPermitidas(total) { return Math.max(1, Math.min(PG.parcelasMax, Math.floor(total / PG.parcelaMinima))); }

const json = (status, body) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
});

export function soDigitos(v) { return String(v || '').replace(/\D/g, ''); }

export function cpfValido(c) {
  if (!/^\d{11}$/.test(c) || /^(\d)\1+$/.test(c)) return false;
  for (const t of [9, 10]) {
    let s = 0; for (let i = 0; i < t; i++) s += +c[i] * (t + 1 - i);
    if (((s * 10) % 11) % 10 !== +c[t]) return false;
  }
  return true;
}
export function cnpjValido(c) {
  if (!/^\d{14}$/.test(c) || /^(\d)\1+$/.test(c)) return false;
  const calc = n => { const w = n === 12 ? [5,4,3,2,9,8,7,6,5,4,3,2] : [6,5,4,3,2,9,8,7,6,5,4,3,2]; let s = 0; for (let i = 0; i < n; i++) s += +c[i] * w[i]; const r = s % 11; return r < 2 ? 0 : 11 - r; };
  return calc(12) === +c[12] && calc(13) === +c[13];
}

// Monta o pedido só com dados do catálogo.
export function montarPedido(itens) {
  if (!Array.isArray(itens) || !itens.length || itens.length > 30) throw new Erro(400, 'Carrinho inválido.');
  const linhas = itens.map(i => {
    const p = PRODUTOS[i && i.id];
    const qtd = Math.floor(Number(i && i.qtd));
    if (!p || !(qtd >= 1 && qtd <= 50)) throw new Erro(400, 'Há um item inválido no carrinho. Atualize a página e tente de novo.');
    return { id: p.id, nome: p.nome, qtd, valor: Math.round(p.preco * qtd * 100) / 100 };
  });
  const total = Math.round(linhas.reduce((s, l) => s + l.valor, 0) * 100) / 100;
  const descricao = ('Bravos Studios: ' + linhas.map(l => `${l.qtd}x ${l.nome}`).join(', ')).slice(0, 480);
  return { linhas, total, descricao };
}

export class Erro extends Error { constructor(status, msg) { super(msg); this.status = status; } }

function dataVencimento(dias = 3) {
  const d = new Date(Date.now() + dias * 864e5);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(d); // AAAA-MM-DD
}

async function asaas(caminho, opcoes = {}) {
  const base = (process.env.ASAAS_BASE_URL || 'https://api-sandbox.asaas.com/v3').replace(/\/$/, '');
  const r = await fetch(base + caminho, {
    ...opcoes,
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'bravos-studios-site', access_token: process.env.ASAAS_API_KEY || '', ...(opcoes.headers || {}) }
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = (d.errors && d.errors.map(e => e.description).join(' ')) || `Asaas respondeu ${r.status}`;
    console.error('Asaas', caminho, r.status, msg);
    throw new Erro(502, 'O pagamento recusou os dados: ' + msg);
  }
  return d;
}

// Cria (ou reaproveita) o cliente e a cobrança. Exportada para testes.
export async function criarCobranca({ usuario, cliente, formaPagamento, pedido, parcelas = 1 }) {
  const busca = await asaas('/customers?cpfCnpj=' + cliente.cpfCnpj + '&limit=1');
  let clienteId = busca.data && busca.data[0] && busca.data[0].id;
  if (!clienteId) {
    const novo = await asaas('/customers', {
      method: 'POST',
      body: JSON.stringify({ name: cliente.nome, cpfCnpj: cliente.cpfCnpj, email: usuario.email, mobilePhone: cliente.telefone, externalReference: usuario.id, notificationDisabled: false })
    });
    clienteId = novo.id;
  }
  const ref = 'BRV-' + Date.now().toString(36).toUpperCase();
  const corpo = { customer: clienteId, billingType: formaPagamento, dueDate: dataVencimento(3), description: pedido.descricao, externalReference: ref };
  if (formaPagamento === 'CREDIT_CARD' && parcelas > 1) { corpo.installmentCount = parcelas; corpo.totalValue = pedido.total; }
  else corpo.value = pedido.total;
  const cobranca = await asaas('/payments', { method: 'POST', body: JSON.stringify(corpo) });
  return { id: cobranca.id, referencia: ref, invoiceUrl: cobranca.invoiceUrl, valor: pedido.total };
}

async function usuarioDoToken(token) {
  const url = process.env.SUPABASE_URL, chave = process.env.SUPABASE_ANON_KEY;
  if (!url || !chave) throw new Erro(503, 'Login ainda não configurado no servidor.');
  const r = await fetch(url.replace(/\/$/, '') + '/auth/v1/user', { headers: { apikey: chave, Authorization: 'Bearer ' + token } });
  if (!r.ok) throw new Erro(401, 'Sua sessão expirou. Entre de novo para pagar.');
  const u = await r.json();
  if (!u || !u.id || !u.email) throw new Erro(401, 'Sua sessão expirou. Entre de novo para pagar.');
  return { id: u.id, email: u.email };
}

export default async (req) => {
  if (req.method !== 'POST') return json(405, { erro: 'Use POST.' });
  try {
    if (!process.env.ASAAS_API_KEY) throw new Erro(503, 'Pagamento ainda não configurado no servidor.');
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (!token) throw new Erro(401, 'Entre na sua conta para pagar.');
    const usuario = await usuarioDoToken(token);

    let corpo; try { corpo = await req.json(); } catch { throw new Erro(400, 'Pedido inválido.'); }
    const c = corpo.cliente || {};
    const cliente = { nome: String(c.nome || '').trim().slice(0, 120), cpfCnpj: soDigitos(c.cpfCnpj), telefone: soDigitos(c.telefone).slice(0, 11) };
    if (cliente.nome.length < 3) throw new Erro(400, 'Informe seu nome completo.');
    if (!(cpfValido(cliente.cpfCnpj) || cnpjValido(cliente.cpfCnpj))) throw new Erro(400, 'CPF ou CNPJ inválido.');
    if (cliente.telefone.length < 10) throw new Erro(400, 'Informe o celular com DDD.');
    const formaPagamento = FORMAS.has(corpo.formaPagamento) ? corpo.formaPagamento : 'UNDEFINED';

    const pedido = montarPedido(corpo.itens);
    const pedidas = Math.floor(Number(corpo.parcelas) || 1);
    if (pedidas < 1 || pedidas > parcelasPermitidas(pedido.total)) throw new Erro(400, 'Número de parcelas indisponível para este valor.');
    const r = await criarCobranca({ usuario, cliente, formaPagamento, pedido, parcelas: formaPagamento === 'CREDIT_CARD' ? pedidas : 1 });
    return json(200, r);
  } catch (e) {
    if (e instanceof Erro) return json(e.status, { erro: e.message });
    console.error(e);
    return json(500, { erro: 'Erro inesperado. Tente de novo em instantes.' });
  }
};
