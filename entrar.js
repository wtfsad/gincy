// Página "Entrar": entrar, criar conta e recuperar senha
Shell.mount();

(async function () {
  const $ = (s) => document.querySelector(s);
  const card = $('#card'), title = $('#authTitle'), sub = $('#authSub');
  const err = $('#authError'), ok = $('#authOk');
  const forms = { entrar: $('#formLogin'), criar: $('#formSignup'), recuperar: $('#formReset') };
  const text = {
    entrar: ['Entrar', 'Acesse a sua conta GINCY.'],
    criar: ['Criar conta', 'Crie a sua conta para comprar e salvar suas peças.'],
    recuperar: ['Recuperar senha', 'Digite o e-mail da sua conta e enviaremos um link para criar uma nova senha.'],
  };
  const MIN_PASS = 8;

  const showError = (m) => { ok.hidden = true; err.textContent = m; err.hidden = !m; };
  const showOk = (m) => { err.hidden = true; ok.textContent = m; ok.hidden = !m; };

  /* ---------- alternar entre as três telas (usa o # da URL) ---------- */
  function mode(m, focus) {
    if (!forms[m]) m = 'entrar';
    Object.entries(forms).forEach(([k, f]) => { f.hidden = k !== m; });
    card.dataset.mode = m;
    $('#googleBox').hidden = m === 'recuperar';
    title.textContent = text[m][0]; sub.textContent = text[m][1];
    document.title = text[m][0] + ' · GINCY 26©';
    showError(''); showOk('');
    if (focus) forms[m].querySelector('input').focus();
  }
  const fromHash = () => ({ '#criar': 'criar', '#recuperar': 'recuperar' }[location.hash] || 'entrar');
  document.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => {
    history.replaceState(null, '', b.dataset.go === 'entrar' ? 'entrar.html' : '#' + b.dataset.go);
    mode(b.dataset.go, true);
  }));
  window.addEventListener('hashchange', () => mode(fromHash(), false));
  mode(fromHash(), false);

  /* ---------- mostrar/ocultar senha ---------- */
  document.querySelectorAll('.pw-toggle').forEach((t) => t.addEventListener('click', () => {
    const input = document.getElementById(t.getAttribute('aria-controls'));
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    t.textContent = show ? 'Ocultar' : 'Mostrar';
    t.setAttribute('aria-pressed', String(show));
    t.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha');
  }));

  /* ---------- login configurado? ---------- */
  const all = document.querySelectorAll('input, .auth-submit, #googleBtn');
  if (!GincyAuth.configured()) {
    $('#notConfigured').hidden = false;
    all.forEach((e) => { e.disabled = true; });
    return;
  }
  let auth;
  try { auth = await GincyAuth.init(); }
  catch (e) { showError('Não foi possível carregar o login. Confira a conexão e recarregue a página.'); all.forEach((x) => { x.disabled = true; }); return; }

  // já está logado? vai direto para a conta
  if (await GincyAuth.currentUser()) { location.replace('conta.html'); return; }

  /* ---------- envio ---------- */
  const busy = (form, on, label) => {
    const b = form.querySelector('.auth-submit');
    if (on) { b.dataset.label = b.textContent; b.textContent = label; } else b.textContent = b.dataset.label || b.textContent;
    form.querySelectorAll('input, button').forEach((e) => { e.disabled = on; });
    $('#googleBtn').disabled = on;
    form.setAttribute('aria-busy', String(on));
  };
  const validEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  const go = () => location.replace('conta.html');

  forms.entrar.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#liEmail').value.trim(), pass = $('#liPass').value;
    if (!validEmail(email)) { showError('Digite um e-mail válido.'); $('#liEmail').focus(); return; }
    if (!pass) { showError('Digite a sua senha.'); $('#liPass').focus(); return; }
    showError(''); busy(forms.entrar, true, 'Entrando…');
    try { await GincyAuth.signInEmail(email, pass); go(); }
    catch (x) { busy(forms.entrar, false); showError(GincyAuth.message(x)); $('#liPass').focus(); }
  });

  forms.criar.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('#suName').value.trim(), email = $('#suEmail').value.trim(), pass = $('#suPass').value;
    if (!validEmail(email)) { showError('Digite um e-mail válido.'); $('#suEmail').focus(); return; }
    if (pass.length < MIN_PASS) { showError(`A senha precisa ter pelo menos ${MIN_PASS} caracteres.`); $('#suPass').focus(); return; }
    showError(''); busy(forms.criar, true, 'Criando conta…');
    try { await GincyAuth.signUp(name, email, pass); go(); }
    catch (x) { busy(forms.criar, false); showError(GincyAuth.message(x)); }
  });

  forms.recuperar.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = $('#rsEmail').value.trim();
    if (!validEmail(email)) { showError('Digite um e-mail válido.'); $('#rsEmail').focus(); return; }
    showError(''); busy(forms.recuperar, true, 'Enviando…');
    try {
      await GincyAuth.resetPassword(email);
      busy(forms.recuperar, false);
      // mesma resposta exista ou não a conta (não revela quem tem cadastro)
      showOk('Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha. Confira também a caixa de spam.');
    } catch (x) { busy(forms.recuperar, false); showError(GincyAuth.message(x)); }
  });

  $('#googleBtn').addEventListener('click', async () => {
    showError(''); $('#googleBtn').disabled = true;
    try { const r = await GincyAuth.signInGoogle(); if (r) go(); }
    catch (x) { showError(GincyAuth.message(x)); }
    finally { $('#googleBtn').disabled = false; }
  });
})();
