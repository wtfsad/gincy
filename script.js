// Página inicial: cabeçalho, carrossel de paisagens, botão "Compre já" e lookbook.
Shell.mount();

// ---------- Lookbook (gerado a partir do catálogo) ----------
(function () {
  const grid = document.getElementById('grid');
  const render = () => {
    grid.innerHTML = PRODUCTS.map(productCardHTML).join('');
    grid.setAttribute('aria-busy', 'false');
  };
  render();
  Catalog.ready.then(render);   // mostra "Esgotado" assim que a disponibilidade chega
  // só re-renderiza quando mudar algo que afeta o card (outra aba, por exemplo)
  window.addEventListener('storage', render);
})();

// ---------- "Compre já" rola até o lookbook ----------
(function () {
  const target = document.getElementById('lookbook');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  document.getElementById('shopNow').addEventListener('click', () => {
    target.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' });
    target.focus({ preventScroll: true });
  });
})();

// ---------- Carrossel de paisagens ----------
// Desliza para a esquerda a cada 2s; a divisa (gap) fica sempre visível.
// Seta e pontinhos também controlam (pontinhos respondem ao mouse por cima).
(function () {
  const track = document.getElementById('track');
  const dots = [...document.querySelectorAll('#dots button')];
  const arrow = document.getElementById('nextSlide');
  const total = track.children.length;      // última slide = cópia da primeira (loop contínuo)
  const real = total - 1;
  const DURATION = 800, INTERVAL = 2000;
  let index = 0, timer = null, resetTimer = null, hovering = false;

  const step = () => track.parentElement.clientWidth + parseFloat(getComputedStyle(track).columnGap || 0);
  const mark = () => dots.forEach((d, i) => { const on = i === index % real; d.classList.toggle('on', on); d.setAttribute('aria-current', String(on)); });
  const go = (animate) => {
    track.style.transition = animate ? `transform ${DURATION}ms cubic-bezier(.65,0,.35,1)` : 'none';
    track.style.transform = `translateX(${-index * step()}px)`;
    mark();
  };
  const settle = () => {            // se estiver na cópia, volta ao início sem animação
    if (resetTimer) { clearTimeout(resetTimer); resetTimer = null; }
    if (index === real) { index = 0; go(false); track.offsetWidth; }
  };
  const goTo = (i) => { settle(); if (i === index) return; index = i; go(true); };
  const next = () => {
    settle();
    index++; go(true);
    if (index === real) resetTimer = setTimeout(() => { resetTimer = null; index = 0; go(false); }, DURATION + 30);
  };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const start = () => { clearInterval(timer); if (!reduce.matches) timer = setInterval(() => { if (!hovering) next(); }, INTERVAL); };

  mark(); start();
  window.addEventListener('resize', () => go(false));

  arrow.addEventListener('click', () => { next(); start(); });

  // celular: arrastar o dedo para os lados troca a imagem
  const hero = document.querySelector('.hero');
  let tx = 0, ty = 0;
  hero.addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
  hero.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
    if (dx < 0) next(); else { settle(); goTo((index - 1 + real) % real); }
    start();
  }, { passive: true });
  // "passar o mouse" só vale para mouse de verdade (no toque o navegador simula mouseenter e travaria a troca automática)
  const mouseOnly = (fn) => (e) => { if (e.pointerType === 'mouse') fn(); };
  arrow.addEventListener('pointerenter', mouseOnly(() => { hovering = true; }));
  arrow.addEventListener('pointerleave', mouseOnly(() => { hovering = false; start(); }));

  dots.forEach((d, i) => {
    d.addEventListener('pointerenter', mouseOnly(() => { hovering = true; goTo(i); }));
    d.addEventListener('pointerleave', mouseOnly(() => { hovering = false; start(); }));
    d.addEventListener('click', () => { goTo(i); start(); });
  });
})();
