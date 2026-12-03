// Página "Minha conta"
Shell.mount();

(async function () {
  const $ = (s) => document.querySelector(s);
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

  const providers = { 'google.com': 'Google', password: 'E-mail e senha' };
  $('#accName').textContent = user.displayName || 'Não informado';
  $('#accEmail').textContent = user.email || '—';
  $('#accProvider').textContent = (user.providerData || []).map((p) => providers[p.providerId] || p.providerId).join(', ') || '—';
  $('#verifyBox').hidden = user.emailVerified !== false || !user.providerData.some((p) => p.providerId === 'password');
  show('#account');
  document.title = 'Minha conta · GINCY 26©';
  $('#accTitle').focus?.();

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
    catch (e) { $('#signOutBtn').disabled = false; $('#authError').textContent = GincyAuth.message(e); $('#authError').hidden = false; }
  });
})();
