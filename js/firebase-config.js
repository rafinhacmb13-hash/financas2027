// =====================================================================
//  CONFIGURAÇÃO DO FIREBASE
//  Cole aqui os dados do seu projeto (Firebase Console > Configurações
//  do projeto > Seus apps > App da Web > "Configuração do SDK").
//
//  Enquanto o apiKey estiver como "COLE_AQUI", o site roda em
//  MODO DEMONSTRAÇÃO (dados salvos só no navegador).
//
//  Pode subir este arquivo no GitHub sem medo: essas chaves são
//  públicas por natureza. Quem protege seus dados são as regras do
//  Firestore (arquivo firestore.rules).
// =====================================================================

export const firebaseConfig = {
  apiKey: "AIzaSyACHgVB2aWgXkTSASEfyHYamiX8okQ8jt8",
  authDomain: "minhas-financas-a73f0.firebaseapp.com",
  projectId: "minhas-financas-a73f0",
  storageBucket: "minhas-financas-a73f0.firebasestorage.app",
  messagingSenderId: "986307201089",
  appId: "1:986307201089:web:1451eed25bc088551f1ec0"
};

// Opcional: e-mails que podem entrar no site. Deixe [] para liberar
// qualquer conta Google (cada pessoa só enxerga os próprios dados).
// Exemplo: ["seuemail@gmail.com"]
export const emailsPermitidos = [];
