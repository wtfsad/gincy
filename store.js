/* =====================================================================
   Loja compartilhada por todas as páginas: formatação, catálogo,
   favoritos, carrinho (salvos no navegador), avisos e cabeçalho.
   Depende de data.js.
   ===================================================================== */

const HEART_PATH = 'M12 20.5s-7.5-4.6-9.2-9.4C1.6 7.7 3.7 4.5 7 4.5c2 0 3.7 1.1 5 3 1.3-1.9 3-3 5-3 3.3 0 5.4 3.2 4.2 6.6-1.7 4.8-9.2 9.4-9.2 9.4z';

const Fmt = {
  brl: (cents) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }),
};

const MAX_PER_LINE = 10;   // limite por item no carrinho (o estoque real fica só no admin)

const Catalog = {
  // { idDaPeça: { P: true, M: false, ... } } vindo do banco; null = ainda não carregou / sem conexão
  avail: null,
  ready: Promise.resolve(),
  get: (id) => PRODUCTS.find((p) => p.id === id),
  url: (p) => `produto.html?p=${encodeURIComponent(p.id)}`,
  has(p, size) { return !!(this.avail && this.avail[p.id] && this.avail[p.id][size]); },
  sizes(p) { return SIZES.map((s) => [s, this.has(p, s) ? 1 : 0]); },       // [[tamanho, disponível 1|0], ...]
  // limite de unidades por pedido: sem o dado do banco, não bloqueia (o carrinho não some se ficar offline)
  stock(p, size) { return this.avail ? (this.has(p, size) ? MAX_PER_LINE : 0) : MAX_PER_LINE; },
  /* 'unknown' = estoque ainda não lançado · 'soldout' = tudo esgotado · 'ok' = há tamanho disponível */
  status(p) {
    if (!this.avail || !this.avail[p.id]) return 'unknown';
    return SIZES.some((s) => this.has(p, s)) ? 'ok' : 'soldout';
  },
  /* lê a disponibilidade (só sim/não por tamanho) direto da API pública do Firestore */
  async load() {
    const c = typeof FIREBASE_CONFIG !== 'undefined' ? FIREBASE_CONFIG : null;
    if (!c || !c.projectId) return;
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 6000);
    try {
      const url = `https://firestore.googleapis.com/v1/projects/${c.projectId}/databases/(default)/documents/availability?pageSize=100&key=${encodeURIComponent(c.apiKey)}`;
      const r = await fetch(url, { signal: ctl.signal, cache: 'no-store' });
      if (!r.ok) return;
      const j = await r.json(), out = {};
      (j.documents || []).forEach((d) => {
        const id = d.name.split('/').pop();
        out[id] = {};
        SIZES.forEach((s) => { out[id][s] = !!(d.fields && d.fields[s] && d.fields[s].booleanValue); });
      });
      this.avail = out;
    } catch (e) { /* sem conexão: segue como "indisponível no momento" */ }
    finally { clearTimeout(timer); }
  },
};

const storage = {
  read(key, fallback) { try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch (e) { return fallback; } },
  write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {} },
};

const Store = {
  listeners: [],
  onChange(fn) { this.listeners.push(fn); },
  changed() { this.badges(); this.listeners.forEach((fn) => fn()); },
  badges() {
    const set = (kind, n) => document.querySelectorAll(`[data-badge="${kind}"]`).forEach((b) => {
      b.textContent = n; b.classList.toggle('show', n > 0);
      const label = kind === 'fav' ? `${n} ${n === 1 ? 'favorito' : 'favoritos'}` : `${n} ${n === 1 ? 'item' : 'itens'} no carrinho`;
      b.closest('a,button')?.setAttribute('aria-label', (kind === 'fav' ? 'Favoritos' : 'Carrinho') + (n ? `, ${label}` : ''));
    });
    set('fav', Favs.get().length);
    set('cart', Cart.count());
  },
};

/* ---------------- Favoritos ---------------- */
const Favs = {
  key: 'gincy-favs',
  get() { return storage.read(this.key, []).filter((id) => Catalog.get(id)); },
  has(id) { return this.get().includes(id); },
  toggle(id) {
    const list = this.get();
    const on = !list.includes(id);
    storage.write(this.key, on ? [...list, id] : list.filter((x) => x !== id));
    Store.changed();
    return on;
  },
};

/* ---------------- Carrinho ---------------- */
// Cada linha = { id, size, qty }. Mesma peça em tamanhos diferentes = linhas diferentes.
const Cart = {
  key: 'gincy-cart',
  get() {
    return storage.read(this.key, []).filter((l) => {
      const p = Catalog.get(l.id);
      return p && Catalog.stock(p, l.size) > 0 && l.qty > 0;
    }).map((l) => ({ ...l, qty: Math.min(l.qty, Catalog.stock(Catalog.get(l.id), l.size)) }));
  },
  save(list) { storage.write(this.key, list); Store.changed(); },
  count() { return this.get().reduce((n, l) => n + l.qty, 0); },
  subtotal() { return this.get().reduce((s, l) => s + l.qty * Catalog.get(l.id).price, 0); },
  qtyOf(id, size) { return this.get().find((l) => l.id === id && l.size === size)?.qty || 0; },
  /* devolve { ok, message } */
  add(id, size) {
    const p = Catalog.get(id);
    if (!p) return { ok: false, message: 'Produto não encontrado.' };
    if (!SITE.cartOpen) return { ok: false, message: 'O carrinho ainda não está liberado. Em breve!' };
    if (!size) return { ok: false, message: 'Selecione um tamanho antes de adicionar ao carrinho.' };
    const stock = Catalog.stock(p, size);
    if (stock <= 0) return { ok: false, message: `O tamanho ${size} está indisponível.` };
    const list = this.get();
    const line = list.find((l) => l.id === id && l.size === size);
    if (line && line.qty >= stock) return { ok: false, message: `Você já tem o máximo por pedido do tamanho ${size} no carrinho.` };
    if (line) line.qty += 1; else list.push({ id, size, qty: 1 });
    this.save(list);
    return { ok: true, message: `${p.name} (${size}) adicionada ao carrinho.` };
  },
  setQty(id, size, qty) {
    const p = Catalog.get(id);
    const max = p ? Catalog.stock(p, size) : 0;
    const list = this.get();
    const line = list.find((l) => l.id === id && l.size === size);
    if (!line) return { ok: false };
    if (qty > max) { return { ok: false, message: max ? `O máximo por pedido é ${max} unidades do mesmo tamanho.` : `O tamanho ${size} está indisponível.` }; }
    line.qty = Math.max(1, qty);
    this.save(list);
    return { ok: true };
  },
  remove(id, size) {
    const list = this.get();
    const removed = list.find((l) => l.id === id && l.size === size);
    this.save(list.filter((l) => !(l.id === id && l.size === size)));
    return removed;
  },
  restore(line) {
    const list = this.get();
    const ex = list.find((l) => l.id === line.id && l.size === line.size);
    if (ex) ex.qty = Math.min(ex.qty + line.qty, Catalog.stock(Catalog.get(line.id), line.size)); else list.push(line);
    this.save(list);
  },
};

/* ---------------- Avisos (toast) ---------------- */
const Toast = {
  timer: null,
  show(message, opts = {}) {
    const box = document.getElementById('toast');
    if (!box) return;
    clearTimeout(this.timer);
    box.className = 'toast show' + (opts.error ? ' error' : '');
    box.innerHTML = '';
    const span = document.createElement('span'); span.textContent = message; box.append(span);
    if (opts.action) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = opts.action.label;
      b.addEventListener('click', () => { opts.action.run(); box.classList.remove('show'); });
      box.append(b);
    }
    this.timer = setTimeout(() => box.classList.remove('show'), opts.duration || 4000);
  },
};

/* ---------------- Card de produto (home e favoritos) ---------------- */
function productCardHTML(p) {
  const fav = Favs.has(p.id), url = Catalog.url(p), st = Catalog.status(p);
  const [a, b] = p.images;
  return `
  <article class="product" data-id="${p.id}">
    <div class="img-wrap">
      <a class="card-link" href="${url}" aria-label="Ver ${p.name}">
        <img class="base" src="${a.src}" alt="${a.alt}" loading="lazy">
        ${b ? `<img class="alt" src="${b.src}" alt="" aria-hidden="true" loading="lazy">` : ''}
      </a>
      <button type="button" class="fav${fav ? ' on' : ''}" data-id="${p.id}" aria-pressed="${fav}"
        aria-label="${fav ? 'Remover' : 'Adicionar'} ${p.name} ${fav ? 'dos' : 'aos'} favoritos">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${HEART_PATH}"/></svg>
      </button>
    </div>
    <div class="info">
      <a class="name" href="${url}">${p.name}</a>
      <p class="price">${Fmt.brl(p.price)}</p>
      ${st === 'soldout' ? '<p class="soldout">Esgotado</p>' : ''}
    </div>
  </article>`;
}

/* ---------------- Busca de produtos ----------------
   Tolerante: ignora acentos e maiúsculas, aceita pedaço do nome ("dom per")
   e pequenos erros de digitação ("dolar" encontra "Dollar"). */
const Search = {
  norm: (s) => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim(),

  // distância de edição (quantas letras trocar/colocar/tirar)
  dist(a, b) {
    const m = a.length, n = b.length;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[n];
  },

  // pontuação da peça para a busca (0 = não combina)
  score(p, query) {
    const q = this.norm(query);
    if (!q) return 0;
    const name = this.norm(p.name);
    if (name === q) return 100;
    if (name.startsWith(q)) return 90;
    if (name.includes(q)) return 80;
    const words = name.split(' ').concat(['camiseta']);
    const toks = q.split(' ');
    let total = 0;
    for (const t of toks) {
      const tol = t.length <= 3 ? 0 : t.length <= 6 ? 1 : 2;           // erros aceitos, conforme o tamanho da palavra
      let best = 0;
      for (const w of words) {
        if (w === t) best = Math.max(best, 10);
        else if (w.startsWith(t)) best = Math.max(best, 8);
        else if (t.length >= 3 && w.includes(t)) best = Math.max(best, 6);
        else if (tol && Math.abs(w.length - t.length) <= tol && this.dist(w, t) <= tol) best = Math.max(best, 5);
        else if (tol && w.length > t.length && this.dist(w.slice(0, t.length), t) <= tol) best = Math.max(best, 4);   // digitando ainda, com erro
      }
      if (!best) return 0;                                              // todas as palavras precisam combinar
      total += best;
    }
    return total / toks.length;
  },

  find(query) {
    return PRODUCTS.map((p) => ({ p, s: this.score(p, query) })).filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s).map((x) => x.p);
  },

  // sugestão para completar o que a pessoa digitou (só quando é o começo exato do nome)
  // devolve { text, product }: o texto completo que aparece em cinza e entra no campo ao aceitar
  completion(query) {
    const nq = this.norm(query);
    if (!nq || /\s$/.test(query)) return null;
    // 1) é o começo do nome inteiro ("gincy do" -> "Gincy Dollar")
    const whole = PRODUCTS.find((p) => this.norm(p.name.slice(0, query.length)) === nq && p.name.length > query.length);
    if (whole) return { text: whole.name, product: whole };
    // 2) é o começo de uma palavra do nome ("dol" -> "dollar", "dom per" -> "dom Pérignon")
    const m = query.match(/^(.*?)([^\s]+)$/), head = m ? m[1] : '', last = this.norm(m ? m[2] : query);
    if (!last) return null;
    for (const p of PRODUCTS) {
      const w = p.name.split(' ').find((x) => this.norm(x).startsWith(last) && x.length > (m ? m[2].length : query.length));
      if (w) return { text: head + w, product: p };
    }
    return null;
  },

  uid: 0,
  /* monta o campo de busca com sugestões dentro de `host`; devolve { input } */
  field(host, { value = '' } = {}) {
    const id = ++this.uid, listId = `sf-list-${id}`, inId = `sf-in-${id}`;
    host.innerHTML = `
      <form class="sf" role="search" action="busca.html" method="get">
        <label class="sr-only" for="${inId}">Pesquisar produtos</label>
        <div class="sf-box">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M15.6 8.4l-2.1 5.1-5.1 2.1 2.1-5.1z"/></svg>
          <div class="sf-input">
            <span class="sf-ghost" aria-hidden="true"></span>
            <input id="${inId}" name="q" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"
              role="combobox" aria-expanded="false" aria-controls="${listId}" aria-autocomplete="both" placeholder="Pesquisar peças">
          </div>
          <button type="submit" class="sf-go" aria-label="Buscar">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
          </button>
        </div>
        <ul class="sf-list" id="${listId}" role="listbox" aria-label="Sugestões" hidden></ul>
        <p class="sr-only" role="status" aria-live="polite"></p>
      </form>`;
    const form = host.querySelector('form'), input = host.querySelector('input'), ghost = host.querySelector('.sf-ghost');
    const list = host.querySelector('.sf-list'), live = host.querySelector('[role=status]');
    let items = [], active = -1;

    const setActive = (i) => {
      active = i;
      [...list.children].forEach((li, k) => li.setAttribute('aria-selected', String(k === i)));
      if (i >= 0 && list.children[i] && list.children[i].id) input.setAttribute('aria-activedescendant', list.children[i].id);
      else input.removeAttribute('aria-activedescendant');
    };
    const draw = () => {
      const q = input.value, comp = Search.completion(q);
      ghost.innerHTML = comp ? `<span>${q.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span>${comp.text.slice(q.length).replace(/&/g, '&amp;').replace(/</g, '&lt;')}` : '';
      items = Search.norm(q) ? Search.find(q).slice(0, 4) : [];
      if (!Search.norm(q)) { list.hidden = true; input.setAttribute('aria-expanded', 'false'); live.textContent = ''; setActive(-1); return; }
      list.innerHTML = items.length
        ? items.map((p, k) => `
          <li role="option" id="${listId}-${k}" aria-selected="false">
            <a href="${Catalog.url(p)}" tabindex="-1"><img src="${p.images[0].thumb}" alt=""><span class="sf-name">${p.name}</span><span class="sf-price">${Fmt.brl(p.price)}</span></a>
          </li>`).join('')
        : `<li class="sf-none" role="option" aria-disabled="true" aria-selected="false">Nenhum produto encontrado para “${q.replace(/&/g, '&amp;').replace(/</g, '&lt;')}”.</li>`;
      list.hidden = false; input.setAttribute('aria-expanded', 'true'); setActive(-1);
      live.textContent = items.length ? `${items.length} ${items.length === 1 ? 'sugestão' : 'sugestões'}. Use as setas para escolher.` : 'Nenhum produto encontrado.';
    };

    input.value = value;
    input.addEventListener('input', draw);
    input.addEventListener('keydown', (e) => {
      const atEnd = input.selectionStart === input.value.length && input.selectionEnd === input.value.length;
      if (e.key === 'ArrowDown' && items.length) { e.preventDefault(); setActive((active + 1) % items.length); }
      else if (e.key === 'ArrowUp' && items.length) { e.preventDefault(); setActive((active - 1 + items.length) % items.length); }
      else if ((e.key === 'ArrowRight' || e.key === 'Tab') && atEnd && Search.completion(input.value) && active < 0) {
        e.preventDefault(); input.value = Search.completion(input.value).text; draw();            // aceita a sugestão
      } else if (e.key === 'Enter' && active >= 0 && items[active]) { e.preventDefault(); location.href = Catalog.url(items[active]); }
      else if (e.key === 'Escape' && !list.hidden) { list.hidden = true; input.setAttribute('aria-expanded', 'false'); setActive(-1); e.stopPropagation(); }
    });
    form.addEventListener('submit', (e) => {
      if (!Search.norm(input.value)) { e.preventDefault(); input.focus(); }                       // busca vazia não faz nada
    });
    return { input, form };
  },
};

/* ---------------- Cabeçalho, menu lateral, avisos e redes ---------------- */
const Shell = {
  mount() {
    const slot = document.getElementById('header-slot');
    const hero = slot.dataset.variant === 'hero';
    slot.className = 'topbar' + (hero ? '' : ' solid');
    const logo = '<img class="logo" src="assets/logo.png" alt="GINCY">';
    slot.innerHTML = `
      <button type="button" class="icon-btn menu-btn" id="openMenu" aria-label="Abrir menu" aria-controls="sidebar" aria-expanded="false">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h18M3 12h18M3 17h18"/></svg>
      </button>
      ${hero ? logo : `<a class="logo-link" href="index.html" aria-label="GINCY, ir para o início">${logo}</a>`}
      <nav class="top-right" aria-label="Busca, conta e compras">
        <button type="button" class="icon-btn" id="openSearch" aria-label="Pesquisar produtos" aria-controls="searchPanel" aria-expanded="false" aria-haspopup="dialog">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M15.6 8.4l-2.1 5.1-5.1 2.1 2.1-5.1z"/></svg>
        </button>
        <a class="icon-btn${/(entrar|conta).html$/.test(location.pathname) ? ' current' : ''}" href="conta.html" aria-label="Minha conta">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>
        </a>
        <a class="icon-btn${location.pathname.endsWith('favoritos.html') ? ' current' : ''}" href="favoritos.html" aria-label="Favoritos">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${HEART_PATH}"/></svg>
          <span class="badge" data-badge="fav" aria-hidden="true"></span>
        </a>
        <a class="icon-btn${location.pathname.endsWith('carrinho.html') ? ' current' : ''}" href="carrinho.html" aria-label="Carrinho">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>
          <span class="badge" data-badge="cart" aria-hidden="true"></span>
        </a>
      </nav>`;

    document.body.insertAdjacentHTML('beforeend', `
      <div class="overlay" id="overlay"></div>
      <div class="overlay search-overlay" id="searchOverlay"></div>
      <div class="search-panel" id="searchPanel" role="dialog" aria-label="Pesquisar produtos" hidden>
        <div class="search-inner">
          <div id="searchHost"></div>
          <button type="button" class="sp-close" id="closeSearch" aria-label="Fechar pesquisa">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>
          </button>
        </div>
      </div>
      <aside class="sidebar" id="sidebar" aria-label="Menu" inert>
        <button type="button" class="icon-btn close-btn" id="closeMenu" aria-label="Fechar menu">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>
        </button>
        <nav aria-label="Principal">
          <a href="index.html" class="side-link">Início</a>
          <a href="index.html#lookbook" class="side-link">Lookbook 26</a>
          <a href="favoritos.html" class="side-link">Favoritos</a>
          <a href="carrinho.html" class="side-link">Carrinho</a>
          <a href="https://wa.me/${SITE.whatsapp}" class="side-link" target="_blank" rel="noopener">Contato</a>
        </nav>
      </aside>
      <div id="toast" class="toast" role="status" aria-live="polite"></div>
      <div class="social" id="social">
        <a class="insta" href="https://www.instagram.com/${SITE.instagram}" target="_blank" rel="noopener" aria-label="Instagram @${SITE.instagram}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.3" cy="6.7" r="1" class="dot"/></svg>
        </a>
        <a class="whats" href="https://wa.me/${SITE.whatsapp}" target="_blank" rel="noopener" aria-label="Fale conosco no WhatsApp">
          <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3C8.800 3 3 8.800 3 16c0 2.300.6 4.500 1.700 6.400L3 29l6.800-1.700C11.600 28.400 13.800 29 16 29c7.200 0 13-5.800 13-13S23.200 3 16 3zm0 23.800c-2 0-3.900-.6-5.600-1.600l-.4-.2-4 1 1.100-3.900-.3-.4C5.700 20 5.200 18 5.200 16 5.200 9.900 10 5.200 16 5.200S26.800 10 26.800 16 22 26.800 16 26.800zm5.900-8c-.3-.2-1.900-.9-2.200-1-.3-.1-.5-.2-.7.200-.2.300-.8 1-1 1.200-.2.200-.4.200-.7.100-.3-.2-1.400-.5-2.600-1.600-1-.9-1.600-1.900-1.800-2.300-.2-.3 0-.5.100-.7l.5-.5c.1-.2.200-.3.300-.5.100-.2 0-.4 0-.5l-1-2.300c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.400-.3.300-1 1-1 2.500s1.100 2.900 1.200 3.100c.2.200 2.100 3.200 5.100 4.500 2.900 1.100 2.900.8 3.400.7.600-.1 1.900-.8 2.100-1.500.3-.7.300-1.400.2-1.500-.1-.1-.3-.2-.6-.4z"/></svg>
        </a>
      </div>`);

    const sidebar = document.getElementById('sidebar'), overlay = document.getElementById('overlay');
    const opener = document.getElementById('openMenu');
    const toggle = (open) => {
      sidebar.classList.toggle('open', open); overlay.classList.toggle('open', open);
      sidebar.inert = !open; document.body.classList.toggle('noscroll', open); opener.setAttribute('aria-expanded', String(open));
      if (open) document.getElementById('closeMenu').focus(); else if (sidebar.contains(document.activeElement) || document.activeElement === document.body) opener.focus();
    };
    opener.addEventListener('click', () => toggle(true));
    document.getElementById('closeMenu').addEventListener('click', () => toggle(false));
    overlay.addEventListener('click', () => toggle(false));
    sidebar.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => toggle(false)));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sidebar.classList.contains('open')) toggle(false); });

    // painel de pesquisa (bússola)
    const sPanel = document.getElementById('searchPanel'), sOverlay = document.getElementById('searchOverlay');
    const sOpener = document.getElementById('openSearch');
    const sField = Search.field(document.getElementById('searchHost'));
    const sToggle = (open) => {
      sPanel.hidden = !open; sOverlay.classList.toggle('open', open);
      document.body.classList.toggle('noscroll', open); sOpener.setAttribute('aria-expanded', String(open));
      if (open) { sField.input.focus(); sField.input.select(); }
      else if (sPanel.contains(document.activeElement) || document.activeElement === document.body) sOpener.focus();
    };
    sOpener.addEventListener('click', () => sToggle(sPanel.hidden));
    document.getElementById('closeSearch').addEventListener('click', () => sToggle(false));
    sOverlay.addEventListener('click', () => sToggle(false));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !sPanel.hidden) sToggle(false); });
    sPanel.addEventListener('click', (e) => { if (e.target.closest('.sf-list a')) sToggle(false); });

    // redes sociais: aparecem quando o rodapé (última linha da página) entra na tela
    const social = document.getElementById('social'), footer = document.querySelector('.footer');
    if (footer && 'IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => social.classList.toggle('show', e.intersectionRatio >= 0.6), { threshold: [0, 0.6, 1] }).observe(footer);
    } else {
      const check = () => social.classList.toggle('show', window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 80);
      window.addEventListener('scroll', check, { passive: true }); check();
    }

    Store.badges();
  },
};

/* Favoritar: qualquer botão .fav[data-id] da página */
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.fav[data-id]');
  if (!btn) return;
  e.preventDefault(); e.stopPropagation();
  const p = Catalog.get(btn.dataset.id); if (!p) return;
  const on = Favs.toggle(p.id);
  Toast.show(on ? `${p.name} adicionada aos favoritos.` : `${p.name} removida dos favoritos.`,
    on ? { action: { label: 'Ver favoritos', run: () => { location.href = 'favoritos.html'; } } } : {});
});

/* Mantém botões de favorito e rótulos sincronizados + sincroniza entre abas */
Store.onChange(() => {
  document.querySelectorAll('.fav[data-id]').forEach((b) => {
    const p = Catalog.get(b.dataset.id); if (!p) return;
    const on = Favs.has(p.id);
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', `${on ? 'Remover' : 'Adicionar'} ${p.name} ${on ? 'dos' : 'aos'} favoritos`);
  });
});
window.addEventListener('storage', () => Store.changed());

/* Carrega a disponibilidade (exceto nas páginas que marcam <body data-no-avail>) e avisa as páginas */
if (!document.body.hasAttribute('data-no-avail')) {
  Catalog.ready = Catalog.load().then(() => Store.changed());
}
