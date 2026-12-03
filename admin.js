// Painel de estoque (admin). Só funciona para e-mails em admins/ (veja firestore.rules).
Shell.mount();

(async function () {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const show = (id) => ['#loading', '#blocked', '#panel'].forEach((s) => { $(s).hidden = s !== id; });
  const block = (msg, link) => {
    $('#blockedMsg').textContent = msg;
    const a = $('#blockedLink'); a.textContent = link ? link.text : 'Voltar ao início'; a.href = link ? link.href : 'index.html';
    show('#blocked'); $('#main').focus();
  };

  if (!GincyAuth.configured()) return block('O login ainda não foi ativado neste site.');
  let db, user;
  try { await GincyAuth.init(); db = await GincyAuth.db(); user = await GincyAuth.currentUser(); }
  catch (e) { return block('Não foi possível carregar. Confira a conexão e recarregue a página.'); }

  if (!user) return block('Entre com a sua conta para acessar o painel.', { text: 'Entrar', href: 'entrar.html' });
  if (!(await GincyAuth.isAdmin(user))) {
    return block(`A conta ${user.email} não tem acesso ao painel. Entre com um e-mail de admin.`, { text: 'Voltar para Minha conta', href: 'conta.html' });
  }

  $('#adminEmail').textContent = user.email;
  document.title = 'Estoque · Admin GINCY';
  show('#panel');

  /* ---------------- estoque ---------------- */
  const stock = {};
  try {
    (await db.collection('stock').get()).docs.forEach((d) => { stock[d.id] = d.data(); });
  } catch (e) { $('#products').innerHTML = '<p class="auth-error">Não foi possível ler o estoque. Confira se as regras do banco foram publicadas.</p>'; }

  $('#products').innerHTML = PRODUCTS.map((p) => {
    const cur = stock[p.id] || {};
    return `
    <form class="acc-card stock-card" data-id="${p.id}" novalidate>
      <div class="stock-head"><img src="${p.images[0].thumb}" alt=""><h2>${esc(p.name)}</h2></div>
      <div class="stock-sizes">
        ${SIZES.map((s) => `
          <label class="stock-size"><span>${s}</span>
            <input type="number" inputmode="numeric" min="0" max="9999" step="1" name="${s}" value="${Number.isInteger(cur[s]) ? cur[s] : 0}" aria-label="Quantidade em estoque, tamanho ${s}, ${esc(p.name)}">
          </label>`).join('')}
      </div>
      <div class="stock-foot">
        <button type="submit" class="cta dark">Salvar</button>
        <span class="stock-msg" role="status"></span>
      </div>
    </form>`;
  }).join('');

  $('#products').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target.closest('form.stock-card'); if (!form) return;
    const msg = form.querySelector('.stock-msg'), btn = form.querySelector('button');
    const id = form.dataset.id, qty = {}, flags = {};
    for (const s of SIZES) {
      const raw = form.elements[s].value.trim();
      const n = Number(raw);
      if (raw === '' || !Number.isInteger(n) || n < 0 || n > 9999) {
        msg.textContent = `Tamanho ${s}: digite um número inteiro, de 0 a 9999.`; msg.className = 'stock-msg err'; form.elements[s].focus(); return;
      }
      qty[s] = n; flags[s] = n > 0;
    }
    btn.disabled = true; msg.textContent = 'Salvando…'; msg.className = 'stock-msg';
    try {
      const stamp = firebase.firestore.FieldValue.serverTimestamp();
      const batch = db.batch();
      batch.set(db.collection('stock').doc(id), { ...qty, updatedAt: stamp, updatedBy: user.email });
      batch.set(db.collection('availability').doc(id), { ...flags, updatedAt: stamp });
      await batch.commit();
      msg.textContent = 'Salvo ✓'; msg.className = 'stock-msg ok';
    } catch (err) {
      msg.textContent = err && err.code === 'permission-denied' ? 'Sem permissão para salvar.' : 'Não foi possível salvar. Tente de novo.';
      msg.className = 'stock-msg err';
    } finally { btn.disabled = false; }
  });

  /* ---------------- admins ---------------- */
  const myEmail = user.email.toLowerCase();
  async function renderAdmins() {
    const docs = (await db.collection('admins').get()).docs.map((d) => d.id).sort();
    $('#adminList').innerHTML = docs.map((em) => `
      <li><span>${esc(em)}${em === myEmail ? ' <em class="muted">(você)</em>' : ''}</span>
        ${em === myEmail ? '' : `<button type="button" class="text-link" data-rm="${esc(em)}" aria-label="Remover acesso de ${esc(em)}">Remover</button>`}</li>`).join('');
  }
  const flash = (ok, text) => {
    $('#adminOk').hidden = !ok; $('#adminErr').hidden = !!ok;
    (ok ? $('#adminOk') : $('#adminErr')).textContent = text;
  };
  try { await renderAdmins(); } catch (e) { flash(false, 'Não foi possível carregar a lista de admins.'); }

  $('#adminForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const em = $('#newAdmin').value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return flash(false, 'Digite um e-mail válido.');
    try {
      await db.collection('admins').doc(em).set({ addedBy: user.email, addedAt: firebase.firestore.FieldValue.serverTimestamp() });
      $('#newAdmin').value = ''; flash(true, `${em} agora é admin.`); await renderAdmins();
    } catch (err) { flash(false, 'Não foi possível adicionar. Tente de novo.'); }
  });

  $('#adminList').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-rm]'); if (!b) return;
    const em = b.dataset.rm;
    if (!confirm(`Remover o acesso de ${em}?`)) return;
    try { await db.collection('admins').doc(em).delete(); flash(true, `${em} não é mais admin.`); await renderAdmins(); }
    catch (err) { flash(false, 'Não foi possível remover. Tente de novo.'); }
  });
})();
