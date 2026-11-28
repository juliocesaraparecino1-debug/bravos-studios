// Bravos Studios — catálogo, cards, janela de produto e carrinho.
(function () {
  const CFG = window.BRAVOS || {};
  const KEY = 'bravos_carrinho';
  const brl = v => v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (s, el = document) => el.querySelector(s);

  // ---------- catálogo ----------
  let catalogo = null;
  const pronto = fetch('data/produtos.json').then(r => r.json()).then(d => {
    catalogo = d;
    catalogo.porId = Object.fromEntries(d.produtos.map(p => [p.id, p]));
    return catalogo;
  });

  // ---------- carrinho (localStorage, com proteção) ----------
  function ler() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return memoria; } }
  let memoria = [];
  function gravar(c) { memoria = c; try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} atualizarContador(); }
  function adicionar(id, qtd) {
    const c = ler(); const it = c.find(i => i.id === id);
    if (it) it.qtd = Math.min(50, it.qtd + qtd); else c.push({ id, qtd });
    gravar(c);
  }
  function mudar(id, delta) {
    let c = ler(); const it = c.find(i => i.id === id); if (!it) return;
    it.qtd += delta; if (it.qtd < 1) c = c.filter(i => i.id !== id);
    gravar(c); desenharCarrinho();
  }
  function itens() { return ler().filter(i => catalogo && catalogo.porId[i.id]).map(i => ({ ...i, p: catalogo.porId[i.id] })); }
  function total() { return itens().reduce((s, i) => s + i.p.preco * i.qtd, 0); }
  function atualizarContador() {
    const n = ler().reduce((s, i) => s + i.qtd, 0);
    document.querySelectorAll('[data-count]').forEach(el => { el.textContent = n || ''; el.dataset.n = n; });
    barra(n);
  }
  // barra fixa no rodapé da tela (celular) quando há itens no carrinho
  let bar;
  function barra(n) {
    if (document.body.dataset.semBarra !== undefined) return;
    if (!bar) {
      bar = document.createElement('button'); bar.type = 'button'; bar.className = 'barra'; bar.setAttribute('data-carrinho', '');
      document.body.appendChild(bar);
    }
    const t = catalogo ? total() : 0;
    bar.innerHTML = `<span class="barra-n">${n}</span><span>${n === 1 ? '1 item' : n + ' itens'}${t ? ` · <b>R$ ${brl(t)}</b>` : ''}</span><span class="barra-go">Ver carrinho →</span>`;
    bar.classList.toggle('on', n > 0);
    document.body.classList.toggle('com-barra', n > 0);
  }

  // ---------- cards ----------
  // fotos próprias têm versão de 480 px para o celular
  function img(src) {
    if (/^img\/(produtos|portfolio)\//.test(src)) {
      const pq = src.replace(/\.webp$/, '-480.webp');
      return `<img src="${esc(pq)}" srcset="${esc(pq)} 480w, ${esc(src)} 900w" sizes="(min-width:760px) 260px, 46vw" alt="" loading="lazy" decoding="async">`;
    }
    return `<img src="${esc(src)}" alt="" loading="lazy" decoding="async">`;
  }
  // parcelas no cartão segundo a regra de data/produtos.json
  function parcelas(valor) {
    const pg = (catalogo && catalogo.pagamento) || { parcelasMax: 1, parcelaMinima: 1 };
    return Math.max(1, Math.min(pg.parcelasMax, Math.floor(valor / pg.parcelaMinima)));
  }
  function textoParcela(valor) {
    const n = parcelas(valor);
    return n > 1 ? `ou ${n}x de R$ ${brl(Math.floor(valor / n * 100) / 100)} no cartão` : 'no Pix, cartão ou boleto';
  }
  const PAY = '<span class="pagto" aria-label="Formas de pagamento: Pix, cartão e boleto"><i>Pix</i><i>Cartão</i><i>Boleto</i></span>';
  function card(p) {
    const [r, c] = brl(p.preco).split(',');
    return `<button class="card" type="button" data-produto="${esc(p.id)}" aria-label="${esc(p.nome)}: ${esc(p.breve || '')} R$ ${brl(p.preco)}, ${textoParcela(p.preco)}. Ver detalhes">
      <div class="card-in">
        <div class="card-img">${img(p.imagens[0])}</div>
        <div class="card-line" aria-hidden="true"></div>
        <div class="card-info" aria-hidden="true">
          <h3>${esc(p.nome)}</h3>
          <p class="desc">${esc(p.breve || p.resumo || '')}</p>
          <div class="price"><span><small>R$</small>${r},${c}</span><i class="go">→</i></div>
          <p class="parc">${textoParcela(p.preco)}</p>
          ${PAY}
        </div>
      </div></button>`;
  }

  // ---------- janela de produto ----------
  let dlg, atual, qtd = 1;
  function montarJanela() {
    if (dlg) return;
    dlg = document.createElement('dialog');
    dlg.className = 'sheet'; dlg.setAttribute('aria-labelledby', 'pd-nome');
    document.body.appendChild(dlg);
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener('close', () => { if (location.hash.startsWith('#produto=')) history.replaceState(null, '', location.pathname + location.search); });
  }
  function abrir(id) {
    const p = catalogo && catalogo.porId[id]; if (!p) return;
    montarJanela(); atual = p; qtd = 1;
    const cat = catalogo.categorias.find(c => c.id === p.categoria);
    const msg = encodeURIComponent(`Olá, Bravos! Tenho uma dúvida sobre: ${p.nome}`);
    dlg.innerHTML = `
      <div class="grab" aria-hidden="true"><i></i></div>
      <button class="x" type="button" aria-label="Fechar" data-fechar>×</button>
      <div class="pd-gal">
        <img class="pd-main" src="${esc(p.imagens[0])}" alt="${esc(p.nome)}">
        ${p.imagens.length > 1 ? `<div class="pd-thumbs">${p.imagens.map((src, i) => `<button type="button" class="${i ? '' : 'on'}" data-src="${esc(src)}" aria-label="Foto ${i + 1}"><img src="${esc(src)}" alt=""></button>`).join('')}</div>` : ''}
      </div>
      <div class="pd-body">
        <span class="eyebrow">${esc(cat ? cat.nome : '')}</span>
        <h2 id="pd-nome">${esc(p.nome)}</h2>
        <div class="pd-price">R$ ${brl(p.preco)} <small>${esc(p.unidade || '')}</small></div>
        <div class="pd-pay">${textoParcela(p.preco)} ${PAY}</div>
        <p>${esc(p.descricao)}</p>
        <h4>O que está incluso</h4>
        <ul>${p.inclui.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
        <div class="pd-prazo">⏱ <span>${esc(p.prazo)}</span></div>
        <a class="pd-ask" href="https://wa.me/${CFG.whatsapp}?text=${msg}" target="_blank" rel="noopener">Tirar dúvida no WhatsApp</a>
        <div class="pd-buy">
          <div class="qty" role="group" aria-label="Quantidade"><button type="button" data-q="-1" aria-label="Diminuir">−</button><output>1</output><button type="button" data-q="1" aria-label="Aumentar">+</button></div>
          <button class="btn" type="button" data-add><svg viewBox="0 0 24 24"><path d="M6 7h12l-1 13H7L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>Adicionar</button>
        </div>
      </div>`;
    dlg.querySelector('[data-fechar]').onclick = () => dlg.close();
    arrastarParaFechar(dlg);
    dlg.querySelectorAll('.pd-thumbs button').forEach(b => b.onclick = () => {
      dlg.querySelector('.pd-main').src = b.dataset.src;
      dlg.querySelectorAll('.pd-thumbs button').forEach(x => x.classList.toggle('on', x === b));
    });
    dlg.querySelectorAll('[data-q]').forEach(b => b.onclick = () => {
      qtd = Math.max(1, Math.min(50, qtd + +b.dataset.q)); dlg.querySelector('.qty output').textContent = qtd;
    });
    dlg.querySelector('[data-add]').onclick = () => { adicionar(atual.id, qtd); dlg.close(); toast(`${atual.nome} no carrinho`); abrirCarrinho(); };
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
    history.replaceState(null, '', '#produto=' + p.id);
  }

  // no celular: puxar a janela para baixo fecha
  function arrastarParaFechar(el) {
    if (el._arr) return; el._arr = true;
    let y0 = null, dy = 0;
    el.addEventListener('touchstart', e => { if (el.scrollTop > 0 || matchMedia('(min-width:760px)').matches) return; y0 = e.touches[0].clientY; dy = 0; el.style.transition = 'none'; }, { passive: true });
    el.addEventListener('touchmove', e => { if (y0 === null) return; dy = Math.max(0, e.touches[0].clientY - y0); el.style.transform = `translateY(${dy}px)`; }, { passive: true });
    el.addEventListener('touchend', () => {
      if (y0 === null) return; y0 = null; el.style.transition = 'transform .25s';
      if (dy > 90) { el.style.transform = 'translateY(100%)'; setTimeout(() => { el.close(); el.style.transform = ''; el.style.transition = ''; }, 200); }
      else el.style.transform = '';
    });
  }

  // ---------- gaveta do carrinho ----------
  let gav;
  function abrirCarrinho() {
    if (!gav) {
      gav = document.createElement('dialog'); gav.className = 'cart'; gav.setAttribute('aria-label', 'Carrinho');
      document.body.appendChild(gav);
      gav.addEventListener('click', e => { if (e.target === gav) gav.close(); });
    }
    pronto.then(() => { desenharCarrinho(); if (!gav.open) gav.showModal(); });
  }
  function desenharCarrinho() {
    if (!gav) return;
    const lista = itens();
    gav.innerHTML = `
      <div class="cart-h"><h2>Seu carrinho</h2><a class="cart-conta" href="entrar.html">Minha conta</a><button class="x" type="button" aria-label="Fechar" data-fechar>×</button></div>
      <div class="cart-list">${lista.length ? lista.map(i => `
        <div class="ci">
          <img src="${esc(i.p.imagens[0])}" alt="">
          <div><h3>${esc(i.p.nome)}</h3><small>${esc(i.p.unidade || '')}</small><div class="p">R$ ${brl(i.p.preco * i.qtd)}</div></div>
          <div class="qty"><button type="button" data-m="${esc(i.id)}" data-d="-1" aria-label="Diminuir">−</button><output>${i.qtd}</output><button type="button" data-m="${esc(i.id)}" data-d="1" aria-label="Aumentar">+</button></div>
        </div>`).join('') : `<div class="cart-empty"><b>Carrinho vazio</b>Escolha um produto para começar.</div>`}
      </div>
      <div class="cart-f">
        ${lista.length ? `<div class="sum"><span>Total</span><b>R$ ${brl(total())}</b></div>
        <a class="btn block" href="checkout.html">Finalizar compra</a>
        <small>Pagamento seguro por Pix, cartão ou boleto via Asaas</small>`
        : `<a class="btn block dark" href="servicos.html">Ver produtos</a>`}
      </div>`;
    gav.querySelector('[data-fechar]').onclick = () => gav.close();
    gav.querySelectorAll('[data-m]').forEach(b => b.onclick = () => mudar(b.dataset.m, +b.dataset.d));
  }

  // ---------- aviso rápido ----------
  let tt;
  function toast(t) {
    let el = $('.toast'); if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = t; el.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('on'), 2200);
  }

  // ---------- ligações gerais ----------
  document.addEventListener('click', e => {
    const c = e.target.closest('[data-produto]'); if (c) { e.preventDefault(); pronto.then(() => abrir(c.dataset.produto)); return; }
    if (e.target.closest('[data-carrinho]')) { e.preventDefault(); abrirCarrinho(); }
  });
  document.querySelectorAll('[data-wa]').forEach(a => {
    a.href = `https://wa.me/${CFG.whatsapp}?text=${encodeURIComponent(a.dataset.wa || 'Olá, Bravos! Quero fazer um orçamento.')}`;
    a.target = '_blank'; a.rel = 'noopener';
  });
  document.querySelectorAll('[data-ano]').forEach(el => el.textContent = new Date().getFullYear());
  atualizarContador();
  pronto.then(() => {
    atualizarContador();
    const m = location.hash.match(/^#produto=([\w-]+)/); if (m) abrir(m[1]);
  });

  window.Loja = { pronto, card, parcelas, textoParcela, abrir, abrirCarrinho, itens, total, brl, esc, limpar: () => gravar([]), toast };
})();
