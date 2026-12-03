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
