// Página "Minha conta": abas Pedidos e Perfil
Shell.mount();

/* ---------------------------------------------------------------------
   PEDIDOS
   Ainda não existe finalização de compra nem banco de dados de pedidos,
   então a lista vem vazia. Quando o checkout existir, é só devolver aqui
   os pedidos da cliente (user.uid) neste formato:
     { id, number, date (ms), status, total (centavos),
       items: [{ productId, name, size, qty, price (centavos) }] }
   --------------------------------------------------------------------- */
async function loadOrders(user) { return []; }

(async function () {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const show = (id) => ['#loading', '#notConfigured', '#account'].forEach((s) => { $(s).hidden = s !== id; });

  if (!GincyAuth.configured()) { show('#notConfigured'); $('#main').focus(); return; }

  try { await GincyAuth.init(); }
  catch (e) {
    show('#notConfigured');
    $('#notConfigured .auth-notice').textContent = 'Não foi possível carregar o login. Confira a conexão e recarregue a página.';
    return;
  }

  const user = await GincyAuth.currentUser();
  if (!user) { location.replace('entrar.html'); return; }

  // ----- dados do perfil
  const providers = { 'google.com': 'Google', password: 'E-mail e senha' };
  $('#accName').textContent = user.displayName || 'Não informado';
  $('#accEmail').textContent = user.email || '—';
  $('#accProvider').textContent = (user.providerData || []).map((p) => providers[p.providerId] || p.providerId).join(', ') || '—';
  $('#verifyBox').hidden = user.emailVerified !== false || !user.providerData.some((p) => p.providerId === 'password');
  $('#accHello').textContent = 'Olá, ' + ((user.displayName || user.email || '').split(' ')[0]) + '.';
  show('#account');

  // link do painel de estoque, só para quem é admin (checa em segundo plano)
  GincyAuth.isAdmin(user).then((ok) => { $('#adminLink').hidden = !ok; });

  // ----- abas (#pedidos / #perfil)
  function tab() {
    const t = location.hash === '#perfil' ? 'perfil' : 'pedidos';
    $('#panelPedidos').hidden = t !== 'pedidos';
    $('#panelPerfil').hidden = t !== 'perfil';
    document.querySelectorAll('.acc-nav a').forEach((a) => {
      if (a.dataset.tab === t) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.title = (t === 'perfil' ? 'Perfil' : 'Pedidos') + ' · Minha conta · GINCY 26©';
  }
  window.addEventListener('hashchange', tab);
  tab();

  // ----- pedidos
  const STATUS = { pending: 'Aguardando pagamento', paid: 'Pago', shipped: 'Enviado', delivered: 'Entregue', canceled: 'Cancelado' };
  function renderOrders(list) {
    $('#ordersLoading').hidden = true;
    if (!list.length) { $('#ordersEmpty').hidden = false; return; }
    const ul = $('#ordersList');
    ul.innerHTML = list.slice().sort((a, b) => b.date - a.date).map((o) => `
      <li class="acc-card order">
        <div class="order-head">
          <div><strong>Pedido ${esc(o.number || o.id)}</strong>
            <span class="muted">${new Date(o.date).toLocaleDateString('pt-BR')}</span></div>
          <span class="order-status">${esc(STATUS[o.status] || o.status)}</span>
        </div>
        <ul class="order-items">${(o.items || []).map((i) => `
          <li><span>${esc(i.qty)}× ${esc(i.name)}${i.size ? ' · ' + esc(i.size) : ''}</span><span>${Fmt.brl(i.price * i.qty)}</span></li>`).join('')}
        </ul>
        <div class="order-total"><span>Total</span><strong>${Fmt.brl(o.total)}</strong></div>
      </li>`).join('');
    ul.hidden = false;
  }
  try { renderOrders(await loadOrders(user)); }
  catch (e) {
    $('#ordersLoading').textContent = 'Não foi possível carregar seus pedidos agora. Tente de novo em instantes.';
  }

  // ----- endereços (users/<uid>/addresses)
  const form = $('#addrForm');
  const f = (n) => form.elements[n];
  let addrs = [], editingId = '';
  const fmtCep = (v) => { const d = String(v).replace(/\D/g, '').slice(0, 8); return d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d; };
  f('state').insertAdjacentHTML('beforeend', Addresses.UFS.map((u) => `<option>${u}</option>`).join(''));

  function addrErr(msg) { const e = $('#addrError'); e.textContent = msg || ''; e.hidden = !msg; }
  function formErr(msg, field) {
    const e = $('#addrFormError'); e.textContent = msg || ''; e.hidden = !msg;
    Array.from(form.elements).forEach((el) => el.removeAttribute('aria-invalid'));
    if (field && f(field)) { f(field).setAttribute('aria-invalid', 'true'); f(field).focus(); }
  }

  function renderAddrs() {
    $('#addrLoading').hidden = true;
    $('#addrEmpty').hidden = addrs.length > 0;
    const ul = $('#addrList');
    ul.hidden = !addrs.length;
    $('#addrAdd').disabled = addrs.length >= Addresses.MAX;
    $('#addrAdd').title = addrs.length >= Addresses.MAX ? 'Limite de ' + Addresses.MAX + ' endereços' : '';
    ul.innerHTML = addrs.map((a) => `
      <li class="acc-card addr-item" data-id="${esc(a.id)}">
        <p class="addr-name">${esc(a.name)}${a.isDefault ? '<span class="addr-badge">Principal</span>' : ''}</p>
        <p>${esc(a.street)}, ${esc(a.number)}${a.complement ? ' – ' + esc(a.complement) : ''}</p>
        <p>${esc(a.district)} · ${esc(a.city)}/${esc(a.state)}</p>
        <p>CEP ${esc(fmtCep(a.cep))}${a.phone ? ' · ' + esc(a.phone) : ''}</p>
        <div class="addr-actions">
          <button type="button" class="text-link" data-act="edit">Editar</button>
          ${a.isDefault ? '' : '<button type="button" class="text-link" data-act="default">Tornar principal</button>'}
          <button type="button" class="text-link" data-act="delete">Excluir</button>
        </div>
      </li>`).join('');
  }

  async function reloadAddrs() {
    try { addrs = await Addresses.list(user); addrErr(''); }
    catch (e) { $('#addrLoading').hidden = true; addrErr('Não foi possível carregar seus endereços agora. Tente de novo em instantes.'); return; }
    renderAddrs();
  }

  function openForm(a) {
    editingId = a ? a.id : '';
    form.reset(); formErr('');
    $('#addrFormTitle').textContent = a ? 'Editar endereço' : 'Novo endereço';
    if (a) {
      ['name', 'phone', 'street', 'number', 'complement', 'district', 'city', 'state'].forEach((k) => { f(k).value = a[k] || ''; });
      f('cep').value = fmtCep(a.cep); f('isDefault').checked = !!a.isDefault;
    } else {
      f('name').value = user.displayName || '';
      f('isDefault').checked = addrs.length === 0;
    }
    form.hidden = false;
    form.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    f(a ? 'name' : (f('name').value ? 'cep' : 'name')).focus();
  }
  function closeForm(focusEl) { form.hidden = true; formErr(''); if (focusEl) focusEl.focus(); }

  $('#addrAdd').addEventListener('click', () => { addrErr(''); openForm(null); });
  $('#addrCancel').addEventListener('click', () => closeForm($('#addrAdd')));
  form.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeForm($('#addrAdd')); });

  // CEP: máscara e preenchimento automático (ViaCEP) sem sobrescrever o que a cliente já digitou
  f('cep').addEventListener('input', async () => {
    f('cep').value = fmtCep(f('cep').value);
    const cep = f('cep').value.replace(/\D/g, '');
    if (cep.length !== 8) return;
    try {
      const r = await fetch('https://viacep.com.br/ws/' + cep + '/json/');
      const j = await r.json();
      if (!j || j.erro || f('cep').value.replace(/\D/g, '') !== cep) return;
      if (!f('street').value) f('street').value = j.logradouro || '';
      if (!f('district').value) f('district').value = j.bairro || '';
      if (!f('city').value) f('city').value = j.localidade || '';
      if (!f('state').value) f('state').value = j.uf || '';
      if (f('street').value) f('number').focus();
    } catch (e) { /* sem internet ou ViaCEP fora: ela preenche à mão */ }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const res = Addresses.clean(Object.fromEntries(['name', 'cep', 'phone', 'street', 'number', 'complement', 'district', 'city', 'state'].map((k) => [k, f(k).value])));
    if (res.error) { formErr(res.error, res.field); return; }
    formErr('');
    const b = $('#addrSave'); b.disabled = true; b.textContent = 'Salvando…';
    try {
      await Addresses.save(user, editingId, res.data, f('isDefault').checked);
      closeForm(); await reloadAddrs(); $('#addrAdd').focus();
    } catch (err) {
      formErr(err && err.code === 'limit' ? 'Você já tem ' + Addresses.MAX + ' endereços. Exclua um para adicionar outro.' : 'Não foi possível salvar o endereço agora. Tente de novo.');
    } finally { b.disabled = false; b.textContent = 'Salvar endereço'; }
  });

  $('#addrList').addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const li = btn.closest('li'), id = li.dataset.id, a = addrs.find((x) => x.id === id);
    if (!a) return;
    addrErr('');
    if (btn.dataset.act === 'edit') { openForm(a); return; }
    btn.disabled = true;
    try {
      if (btn.dataset.act === 'default') await Addresses.setDefault(user, id);
      else {
        if (!confirm('Excluir este endereço?')) { btn.disabled = false; return; }
        await Addresses.remove(user, id);
      }
      await reloadAddrs();
    } catch (err) { btn.disabled = false; addrErr('Não foi possível concluir agora. Tente de novo.'); }
  });

  reloadAddrs();

  $('#resendBtn').addEventListener('click', async () => {
    const b = $('#resendBtn'); b.disabled = true;
    try {
      await user.sendEmailVerification();
      $('#authError').hidden = true; $('#authOk').textContent = 'Enviamos o e-mail de confirmação de novo. Confira a caixa de entrada e o spam.'; $('#authOk').hidden = false;
    } catch (e) { $('#authOk').hidden = true; $('#authError').textContent = GincyAuth.message(e); $('#authError').hidden = false; }
    finally { b.disabled = false; }
  });

  $('#signOutBtn').addEventListener('click', async () => {
    $('#signOutBtn').disabled = true;
    try { await GincyAuth.signOut(); location.replace('entrar.html'); }
    catch (e) { $('#signOutBtn').disabled = false; $('#authError').textContent = GincyAuth.message(e); $('#authError').hidden = false; location.hash = '#perfil'; }
  });
})();
