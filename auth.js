/* =====================================================================
   Autenticação (Firebase Auth, versão "compat" via CDN — sem build).
   Usado só pelas páginas entrar.html e conta.html.
   Depende de firebase-config.js.
   ===================================================================== */
const FIREBASE_VERSION = '10.14.1';

const GincyAuth = {
  auth: null,

  configured() {
    return typeof FIREBASE_CONFIG !== 'undefined' && !!FIREBASE_CONFIG && !!FIREBASE_CONFIG.apiKey && !!FIREBASE_CONFIG.projectId;
  },

  _add(src) {
    return new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = () => fail(new Error('sdk'));
      document.head.append(s);
    });
  },

  // carrega o SDK do Firebase (a menos que já esteja na página)
  loadSdk() {
    if (window.firebase && firebase.auth) return Promise.resolve();
    const base = `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/`;
    return this._add(base + 'firebase-app-compat.js').then(() => this._add(base + 'firebase-auth-compat.js'));
  },

  /* banco de dados (Firestore): só carregado na área admin */
  async db() {
    await this.init();
    if (!firebase.firestore) await this._add(`https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-firestore-compat.js`);
    return firebase.firestore();
  },

  /* a conta é de admin se existir o documento admins/<email>. As regras do banco
     garantem que só o próprio e-mail (ou outro admin) consegue ler esse documento. */
  async isAdmin(user) {
    if (!user || !user.email) return false;
    try {
      const doc = await (await this.db()).collection('admins').doc(user.email.toLowerCase()).get();
      return doc.exists;
    } catch (e) { return false; }
  },

  /* devolve o objeto auth, ou null se o login não foi configurado */
  async init() {
    if (!this.configured()) return null;
    await this.loadSdk();
    if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
    this.auth = firebase.auth();
    this.auth.languageCode = 'pt-BR';
    return this.auth;
  },

  // espera o Firebase dizer se há alguém logado (primeira resposta)
  currentUser() {
    return new Promise((resolve) => {
      const off = this.auth.onAuthStateChanged((u) => { off(); resolve(u); });
    });
  },

  async signInEmail(email, password) { return this.auth.signInWithEmailAndPassword(email, password); },

  async signUp(name, email, password) {
    const cred = await this.auth.createUserWithEmailAndPassword(email, password);
    if (name) await cred.user.updateProfile({ displayName: name });
    try { await cred.user.sendEmailVerification(); } catch (e) { /* o cadastro já deu certo; o reenvio fica na página "Minha conta" */ }
    return cred;
  },

  async signInGoogle() {
    const provider = new firebase.auth.GoogleAuthProvider();
    try {
      return await this.auth.signInWithPopup(provider);
    } catch (e) {
      if (e.code === 'auth/popup-blocked') { await this.auth.signInWithRedirect(provider); return null; }  // celulares que bloqueiam popup
      throw e;
    }
  },

  resetPassword(email) { return this.auth.sendPasswordResetEmail(email); },
  signOut() { return this.auth.signOut(); },

  /* mensagens em português para os erros do Firebase; '' = não mostrar nada */
  message(err) {
    const code = (err && err.code) || '';
    const map = {
      'auth/invalid-email': 'Esse e-mail não parece válido. Confira e tente de novo.',
      'auth/missing-email': 'Digite o seu e-mail.',
      'auth/user-disabled': 'Esta conta foi desativada. Fale com a gente pelo WhatsApp.',
      'auth/user-not-found': 'E-mail ou senha incorretos.',
      'auth/wrong-password': 'E-mail ou senha incorretos.',
      'auth/invalid-credential': 'E-mail ou senha incorretos.',
      'auth/invalid-login-credentials': 'E-mail ou senha incorretos.',
      'auth/email-already-in-use': 'Já existe uma conta com esse e-mail. Tente entrar ou recuperar a senha.',
      'auth/weak-password': 'A senha é fraca demais. Use pelo menos 8 caracteres.',
      'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos e tente de novo.',
      'auth/network-request-failed': 'Sem conexão com a internet. Confira e tente de novo.',
      'auth/popup-closed-by-user': '',
      'auth/cancelled-popup-request': '',
      'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Libere pop-ups para este site e tente de novo.',
      'auth/account-exists-with-different-credential': 'Já existe uma conta com esse e-mail usando outra forma de entrar. Entre com e-mail e senha.',
      'auth/operation-not-allowed': 'Esta forma de login ainda não foi ativada no site.',
      'auth/unauthorized-domain': 'Este endereço do site ainda não foi autorizado para login.',
    };
    return code in map ? map[code] : 'Não foi possível concluir agora. Tente de novo em instantes.';
  },
};
