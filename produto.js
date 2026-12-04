// Página de produto: produto.html?p=<id>
Shell.mount();

(async function () {
  const $ = (s) => document.querySelector(s);
  const loading = $('#loading'), notfound = $('#notfound'), pdp = $('#pdp');
  const p = Catalog.get(new URLSearchParams(location.search).get('p'));

  await Catalog.ready;           // espera a disponibilidade dos tamanhos (no máximo ~6s)
  loading.hidden = true;
  if (!p) {
    document.title = 'Peça não encontrada · GINCY 26©';
    notfound.hidden = false;
    $('#main').focus();
    return;
  }
  document.title = `${p.name} · GINCY 26©`;

  const status = Catalog.status(p);              // 'ok' | 'soldout' | 'unknown'
  const sizes = Catalog.sizes(p);
  const canBuy = SITE.cartOpen && status === 'ok';
  const n = p.images.length;

  /* ------------------------- estrutura ------------------------- */
  pdp.innerHTML = `
    <nav class="crumbs" aria-label="Você está em">
      <a href="index.html">Início</a><span aria-hidden="true">/</span>
      <a href="index.html#lookbook">Lookbook 26</a><span aria-hidden="true">/</span>
      <span aria-current="page">${p.name}</span>
    </nav>

    <div class="pdp-grid">
      <section class="gallery" aria-label="Fotos de ${p.name}">
        <ul class="thumbs" id="thumbs">
          ${p.images.map((im, i) => `
            <li><button type="button" class="thumb ${im.kind}" data-i="${i}" aria-label="Ver imagem ${i + 1} de ${n}: ${im.alt}">
              <img src="${im.thumb}" alt="" loading="lazy"></button></li>`).join('')}
        </ul>
        <div class="stage">
          <div class="slides" id="slides" tabindex="0" role="group" aria-roledescription="carrossel"
               aria-label="Galeria de ${p.name}. Use as setas do teclado para trocar de imagem.">
            ${p.images.map((im, i) => `
              <figure class="gslide ${im.kind}" id="gs-${i}" role="group" aria-roledescription="slide" aria-label="${i + 1} de ${n}">
                <img src="${im.src}" alt="${im.alt}" ${i === 0 ? '' : 'loading="lazy"'} draggable="false">
              </figure>`).join('')}
          </div>
          ${n > 1 ? `
          <button type="button" class="g-nav prev" id="gPrev" aria-label="Imagem anterior"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4l-8 8 8 8"/></svg></button>
          <button type="button" class="g-nav next" id="gNext" aria-label="Próxima imagem"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4l8 8-8 8"/></svg></button>` : ''}
          <p class="g-count" aria-hidden="true"><span id="gCur">1</span> / ${n}</p>
          <p class="sr-only" id="gStatus" role="status" aria-live="polite"></p>
        </div>
      </section>

      <section class="info-col" aria-labelledby="pName">
        <p class="eyebrow">${SITE.collection}</p>
        <h1 id="pName">${p.name}</h1>
        <p class="p-price">${Fmt.brl(p.price)}</p>

        ${p.description
          ? `<p class="p-desc">${p.description}</p>`
          : `<p class="p-desc missing">Descrição em breve.</p>`}

        <form id="buyForm" novalidate>
          <fieldset class="sizes" id="sizesBox" ${status === 'ok' ? '' : 'disabled'}>
            <legend>Tamanho</legend>
            <div class="size-grid">
              ${sizes.map(([s, qty]) => `
                <span class="size-opt">
                  <input type="radio" name="size" id="size-${s}" value="${s}" ${qty > 0 ? '' : 'disabled'}>
                  <label for="size-${s}">${s}${qty > 0 ? '' : '<span class="sr-only"> (indisponível)</span>'}</label>
                </span>`).join('')}
            </div>
            ${status === 'unknown' ? `<p class="missing small">Disponibilidade dos tamanhos em atualização.</p>` : ''}
          </fieldset>
          <p class="size-msg" id="sizeMsg" role="alert"></p>

          <button type="button" class="link-btn" id="openGuide">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l14-14 4 4L7 21H3v-4z"/><path d="M13 7l4 4M9 11l2 2M6 14l2 2"/></svg>
            Guia de medidas e como escolher
          </button>

          <div class="buy-row">
            <button type="submit" class="cta dark buy" id="buyBtn" ${canBuy ? '' : 'disabled'}>
              ${!SITE.cartOpen ? 'Compra em breve' : status === 'ok' ? 'Adicionar ao carrinho' : status === 'soldout' ? 'Esgotado' : 'Indisponível no momento'}
            </button>
            <button type="button" class="fav fav-inline" data-id="${p.id}" aria-pressed="false">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${HEART_PATH}"/></svg>
              <span class="fav-text">Favoritar</span>
            </button>
          </div>
          <p class="in-cart" id="inCart" aria-live="polite"></p>
        </form>

        <section class="specs" aria-labelledby="specTitle">
          <h2 id="specTitle">Ficha técnica</h2>
          <dl>
            <div><dt>Peça</dt><dd>Camiseta</dd></div>
            <div><dt>Modelo</dt><dd>${p.name}</dd></div>
            <div><dt>Coleção</dt><dd>${SITE.collection}</dd></div>
            <div><dt>Preço</dt><dd>${Fmt.brl(p.price)}</dd></div>
            ${sizes.length ? `<div><dt>Tamanhos</dt><dd>${sizes.map(([s, q]) => q > 0 ? s : `<s>${s}</s>`).join(' · ')}</dd></div>` : ''}
            ${(p.specs || []).map((r) => `<div><dt>${r.label}</dt><dd>${r.value}</dd></div>`).join('')}
          </dl>
          ${(p.specs || []).length ? '' : '<p class="missing small">Composição, cuidados e medidas ainda não informados.</p>'}
        </section>
      </section>
    </div>`;
  pdp.hidden = false;

  /* ------------------------- galeria ------------------------- */
  const slides = $('#slides'), thumbs = [...document.querySelectorAll('.thumb')];
  const cur = $('#gCur'), gStatus = $('#gStatus');
  let active = 0, raf = null;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  const mark = (i) => {
    if (i === active && thumbs[i].getAttribute('aria-current') === 'true') return;
    active = i; cur.textContent = i + 1;
    thumbs.forEach((t, k) => { t.classList.toggle('on', k === i); t.setAttribute('aria-current', String(k === i)); });
    gStatus.textContent = `Imagem ${i + 1} de ${n}`;
    // mantém a miniatura ativa visível
    const t = thumbs[i], box = $('#thumbs');
    if (box.scrollHeight > box.clientHeight) box.scrollTo({ top: t.offsetTop - 40, behavior: 'smooth' });
    if (box.scrollWidth > box.clientWidth) box.scrollTo({ left: t.offsetLeft - 40, behavior: 'smooth' });
  };
  const show = (i) => {
    i = (i + n) % n;
    slides.scrollTo({ left: i * slides.clientWidth, behavior: reduce.matches ? 'auto' : 'smooth' });
    mark(i);
  };
  // só atualiza o contador/miniatura quando a rolagem termina (evita piscar nas imagens do caminho)
  slides.addEventListener('scroll', () => {
    clearTimeout(raf);
    raf = setTimeout(() => mark(Math.round(slides.scrollLeft / slides.clientWidth)), 120);
  }, { passive: true });
  thumbs.forEach((t) => t.addEventListener('click', () => show(Number(t.dataset.i))));
  $('#gPrev')?.addEventListener('click', () => show(active - 1));
  $('#gNext')?.addEventListener('click', () => show(active + 1));
  slides.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); show(active + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); show(active - 1); }
    if (e.key === 'Home') { e.preventDefault(); show(0); }
    if (e.key === 'End') { e.preventDefault(); show(n - 1); }
  });
  window.addEventListener('resize', () => slides.scrollTo({ left: active * slides.clientWidth, behavior: 'auto' }));
  mark(0); thumbs[0].classList.add('on'); thumbs[0].setAttribute('aria-current', 'true');

  /* ------------------------- compra ------------------------- */
  const form = $('#buyForm'), sizeMsg = $('#sizeMsg'), inCart = $('#inCart'), buyBtn = $('#buyBtn');
  const chosen = () => form.querySelector('input[name="size"]:checked')?.value;

  const refreshCartNote = () => {
    const s = chosen();
    if (!s) { inCart.textContent = ''; return; }
    const q = Cart.qtyOf(p.id, s), max = Catalog.stock(p, s);
    inCart.textContent = q ? `Você já tem ${q} no carrinho (tamanho ${s})${q >= max ? ', o máximo por pedido.' : '.'}` : '';
  };
  form.addEventListener('change', () => { sizeMsg.textContent = ''; $('#sizesBox').classList.remove('invalid'); refreshCartNote();
    Toast.show(`Tamanho ${chosen()} selecionado.`, { duration: 1800 }); });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!canBuy) return;
    const s = chosen();
    if (!s) {
      const msg = 'Selecione um tamanho antes de adicionar ao carrinho.';
      sizeMsg.textContent = msg; $('#sizesBox').classList.add('invalid');
      Toast.show(msg, { error: true });
      (form.querySelector('input[name="size"]:not(:disabled)') || buyBtn).focus();
      return;
    }
    const r = Cart.add(p.id, s);
    if (!r.ok) { Toast.show(r.message, { error: true }); refreshCartNote(); return; }
    Toast.show(r.message, { action: { label: 'Ver carrinho', run: () => { location.href = 'carrinho.html'; } } });
    buyBtn.textContent = 'Adicionada ✓'; buyBtn.classList.add('done');
    setTimeout(() => { buyBtn.textContent = 'Adicionar ao carrinho'; buyBtn.classList.remove('done'); }, 1600);
    refreshCartNote();
  });
  Store.onChange(refreshCartNote);

  /* favoritar: texto do botão acompanha o estado */
  const favBtn = $('.fav-inline'), favText = $('.fav-text');
  const syncFav = () => { favText.textContent = Favs.has(p.id) ? 'Favoritada' : 'Favoritar'; };
  Store.onChange(syncFav); syncFav();
  favBtn.classList.toggle('on', Favs.has(p.id)); favBtn.setAttribute('aria-pressed', String(Favs.has(p.id)));

  /* ------------------------- guia de medidas ------------------------- */
  const dlg = $('#guide'), body = $('#guideBody');
  const wa = `https://wa.me/${SITE.whatsapp}`;
  body.innerHTML = `
    ${SIZE_GUIDE ? `
      <div class="table-wrap"><table>
        <thead><tr><th scope="col">Tamanho</th>${SIZE_GUIDE.columns.map((c) => `<th scope="col">${c}</th>`).join('')}</tr></thead>
        <tbody>${SIZE_GUIDE.rows.map((r) => `<tr><th scope="row">${r.size}</th>${r.values.map((v) => `<td>${v}</td>`).join('')}</tr>`).join('')}</tbody>
      </table></div>`
    : `<p class="missing">A tabela de medidas desta peça ainda não foi cadastrada.</p>`}
    <h3>Como escolher</h3>
    <p>Compare com uma camiseta que você já tem e que veste bem, e confira as medidas dela com as da tabela. Ficou em dúvida? <a href="${wa}" target="_blank" rel="noopener">Fale com a gente no WhatsApp</a>.</p>`;
  $('#openGuide').addEventListener('click', () => { dlg.showModal(); $('#guideClose').focus(); });
  $('#guideClose').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => $('#openGuide').focus());

  /* ------------------------- mais do lookbook ------------------------- */
  const others = PRODUCTS.filter((x) => x.id !== p.id);
  if (others.length) { $('#moreGrid').innerHTML = others.map(productCardHTML).join(''); $('#more').hidden = false; }
})();
