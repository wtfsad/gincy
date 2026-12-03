/* =====================================================================
   CONFIGURAÇÃO DO LOGIN (Firebase Authentication)

   Enquanto isto estiver como `null`, o site funciona normalmente e a
   página "Entrar" avisa que o login ainda não foi ativado.

   Para ativar: crie o projeto no Firebase, registre um "app da Web" e
   cole aqui o objeto firebaseConfig que o Firebase mostra, no formato:

   const FIREBASE_CONFIG = {
     apiKey: "...",
     authDomain: "seu-projeto.firebaseapp.com",
     projectId: "seu-projeto",
     appId: "..."
   };

   Estes valores são públicos por design (não são senhas). A segurança
   vem das regras do Firebase e da lista de "domínios autorizados".
   ===================================================================== */
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCweo9AIZKt2sic7J5fgpXxGKrszG2RUtA",
  authDomain: "gincy-dd8e5.firebaseapp.com",
  projectId: "gincy-dd8e5",
  storageBucket: "gincy-dd8e5.firebasestorage.app",
  messagingSenderId: "1080604407739",
  appId: "1:1080604407739:web:f15ab7f5b83783b5d3b69e"
};
