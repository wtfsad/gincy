// Página do carrinho
Shell.mount();

(function () {
  const layout = document.getElementById('cartLayout');
  const list = document.getElementById('cartList');
  const empty = document.getElementById('empty');
  const subtotal = document.getElementById('subtotal');
  const totalItems = document.getElementById('cartTotalItems');

  function render() {
    const lines = Cart.get();
    totalItems.textContent = lines.length ? `(${Cart.count()})` : '';
    layout.hidden = lines.length === 0;
    empty.hidden = lines.length > 0;
    layout.setAttribute('aria-busy', 'false');
    subtotal.textContent = Fmt.brl(Cart.subtotal());
    document.getElementById('sumCount').textContent = Cart.count();
    document.getElementById('total').textContent = Fmt.brl(Cart.subtotal());   // o frete entra na finalização

    list.innerHTML = lines.map((l) => {
      const p = Catalog.get(l.id), max = Catalog.stock(p, l.size), key = `${l.id}|${l.size}`;
      return `
      <li class="cart-item" data-key="${key}">
        <a class="ci-img" href="${Catalog.url(p)}" tabindex="-1" aria-hidden="true"><img src="${p.images[0].thumb}" alt=""></a>
        <div class="ci-info">
          <a class="ci-name" href="${Catalog.url(p)}">${p.name}</a>
          <p class="ci-meta">Tamanho ${l.size} · ${Fmt.brl(p.price)}</p>
          <div class="qty" role="group" aria-label="Quantidade de ${p.name}, tamanho ${l.size}">
            <button type="button" data-act="dec" aria-label="Diminuir quantidade" ${l.qty <= 1 ? 'disabled' : ''}>−</button>
            <output aria-live="polite" aria-label="Quantidade">${l.qty}</output>
            <button type="button" data-act="inc" aria-label="Aumentar quantidade" ${l.qty >= max ? 'disabled' : ''}>+</button>
          </div>
          ${l.qty >= max ? `<p class="ci-note">Máximo por pedido.</p>` : ''}
        </div>
        <div class="ci-side">
          <strong class="ci-total">${Fmt.brl(p.price * l.qty)}</strong>
          <button type="button" class="ci-remove" data-act="rm" aria-label="Remover ${p.name}, tamanho ${l.size}, do carrinho">Remover</button>
        </div>
      </li>`;
    }).join('');
  }

  list.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]'); if (!btn) return;
    const item = btn.closest('.cart-item');
    const [id, size] = item.dataset.key.split('|');
    const line = Cart.get().find((l) => l.id === id && l.size === size); if (!line) return;
    const p = Catalog.get(id);
    const act = btn.dataset.act;

    if (act === 'rm') {
      const removed = Cart.remove(id, size);
      Toast.show(`${p.name} (${size}) removida do carrinho.`, { action: { label: 'Desfazer', run: () => Cart.restore(removed) }, duration: 6000 });
      document.getElementById('main').focus();
      return;
    }
    const r = Cart.setQty(id, size, line.qty + (act === 'inc' ? 1 : -1));
    if (!r.ok && r.message) Toast.show(r.message, { error: true });
    // devolve o foco ao mesmo botão depois de redesenhar
    const again = list.querySelector(`.cart-item[data-key="${item.dataset.key}"] [data-act="${act}"]`);
    (again && !again.disabled ? again : list.querySelector(`.cart-item[data-key="${item.dataset.key}"] .qty output`))?.focus?.();
  });

  /* pagamento: só habilita quando SITE.checkoutOpen for true (e houver itens) */
  function syncCheckout() {
    const btn = document.getElementById('checkout');
    btn.disabled = !SITE.checkoutOpen || Cart.count() === 0;
    document.getElementById('checkoutNote').hidden = !!SITE.checkoutOpen;
  }
  document.getElementById('checkout').addEventListener('click', () => {
    if (!SITE.checkoutOpen) return;
    Toast.show('Finalização da compra em breve.');
  });

  /* "Talvez você goste": até 3 peças que NÃO estão no carrinho (se sobrarem menos, mostra menos;
     se não sobrar nenhuma, a seção some). Peças com estoque vêm primeiro. */
  let recKey = null;
  function renderRecs() {
    const inCart = new Set(Cart.get().map((l) => l.id));
    const rank = (p) => (Catalog.status(p) === 'soldout' ? 1 : 0);
    const picks = PRODUCTS.filter((p) => !inCart.has(p.id)).sort((a, b) => rank(a) - rank(b)).slice(0, 3);

    // posição: abaixo dos itens (carrinho com peças) ou abaixo do aviso de carrinho vazio
    const recs = document.getElementById('recs'), filled = Cart.count() > 0;
    const col = document.getElementById('cartCol'), empty = document.getElementById('empty');
    if (filled) { if (recs.parentElement !== col) col.append(recs); }
    else if (recs.previousElementSibling !== empty) empty.after(recs);
    recs.classList.toggle('solo', !filled);

    const key = (filled ? 'c' : 'e') + picks.map((p) => p.id + Catalog.status(p)).join('|');
    if (key === recKey) return;                       // evita redesenhar à toa
    recKey = key;
    recs.hidden = picks.length === 0;
    // cada peça alterna sozinha entre as duas imagens principais (as mesmas do lookbook)
    document.getElementById('recGrid').innerHTML = picks.map((p, i) => {
      const [a, b] = p.images, st = Catalog.status(p);
      return `
      <a class="mini" href="${Catalog.url(p)}" aria-label="Ver ${p.name}, ${Fmt.brl(p.price)}${st === 'soldout' ? ', esgotado' : ''}">
        <span class="mini-img" style="--d:${-i * 2.3}s">
          <img class="m1" src="${a.src}" alt="${a.alt}" loading="lazy" draggable="false">
          ${b ? `<img class="m2" src="${b.src}" alt="" aria-hidden="true" loading="lazy" draggable="false">` : ''}
        </span>
        <span class="mini-name">${p.name}</span>
        <span class="mini-price">${st === 'soldout' ? 'Esgotado' : Fmt.brl(p.price)}</span>
      </a>`;
    }).join('');
  }

  Store.onChange(() => { render(); syncCheckout(); renderRecs(); });
  render(); syncCheckout(); renderRecs();
})();
