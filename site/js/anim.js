// Animações: elementos aparecem ao rolar, profundidade no topo e pulinho do carrinho.
(function () {
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('anim');
  if (reduz) return;

  // ---------- aparecer ao rolar ----------
  const ALVOS = '.servicos .title, .card, .vermais, .port-stage, .port-txt, .info .title, .steps li, .swipe-hint, .tile, .faq details, .cta, .foot-top, .page-head, .chip, .cat h2';
  const io = new IntersectionObserver(entradas => {
    // os que entram juntos aparecem em sequência
    let k = 0;
    entradas.filter(e => e.isIntersecting).forEach(e => {
      const d = Math.min(k++, 6) * 70, el = e.target;
      el.style.setProperty('--d', d + 'ms');
      el.classList.add('in');
      setTimeout(() => el.style.removeProperty('--d'), d + 800);
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: .12 });
  function marcar(raiz) {
    raiz.querySelectorAll(ALVOS).forEach(el => { if (!el.classList.contains('rv')) { el.classList.add('rv'); io.observe(el); } });
  }
  marcar(document);
  // cards entram depois (vêm do catálogo)
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) marcar(n.parentElement || document); })))
    .observe(document.body, { childList: true, subtree: true });

  // ---------- profundidade no topo: o BRAVOS anda mais devagar ----------
  const bravos = document.querySelector('.bravos'), hero = document.querySelector('.hero');
  if (bravos && hero) {
    let pend = false;
    addEventListener('scroll', () => {
      if (pend) return; pend = true;
      requestAnimationFrame(() => {
        const y = scrollY, h = hero.offsetHeight;
        if (y < h * 1.2) bravos.style.setProperty('--p', (y * .32).toFixed(1) + 'px');
        pend = false;
      });
    }, { passive: true });
  }

  // ---------- pulinho do contador do carrinho ----------
  let antes = null;
  const obs = new MutationObserver(() => {
    const el = document.querySelector('[data-count]'); if (!el) return;
    const n = +(el.dataset.n || 0);
    if (antes !== null && n > antes) document.querySelectorAll('[data-count], .barra-n').forEach(c => { c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); });
    antes = n;
  });
  document.querySelectorAll('[data-count]').forEach(c => obs.observe(c, { attributes: true, attributeFilter: ['data-n'] }));
})();
