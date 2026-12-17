// =====================================================================
//  CAMADA DE DADOS
//  Tudo que lê ou grava dados passa por aqui. Existem duas versões
//  com as mesmas funções:
//   - FirebaseStore: login com Google + banco Firestore (uso real)
//   - LocalStore:    salva no navegador (modo demonstração)
//
//  Estrutura no Firestore:
//   users/{uid}/lancamentos/{id}  -> receitas, despesas e transferências
//   users/{uid}/config/geral      -> contas, cartões, categorias,
//                                    orçamentos e metas
// =====================================================================

const SDK = "13.4.0"; // versão do Firebase JS SDK
const BASE = `https://www.gstatic.com/firebasejs/${SDK}`;

export const CONFIG_PADRAO = {
  despesa: ["Moradia", "Mercado", "Alimentação", "Transporte", "Saúde", "Educação",
            "Lazer", "Assinaturas", "Compras", "Impostos e taxas", "Outros"],
  receita: ["Salário", "Freelance / Vendas", "Investimentos", "Reembolso", "Outros"],
  contas: [
    { id: "conta-corrente", nome: "Conta corrente", tipo: "banco", saldoInicial: 0 },
    { id: "carteira", nome: "Carteira", tipo: "carteira", saldoInicial: 0 },
    { id: "cartao", nome: "Cartão de crédito", tipo: "cartao", limite: 8000, fechamento: 3, vencimento: 10 }
  ],
  subcategorias: {
    Moradia: ["Aluguel", "Condomínio", "Energia", "Água", "Internet"],
    Transporte: ["Combustível", "App de transporte", "Manutenção"],
    Alimentação: ["Restaurante", "Delivery", "Lanche"],
    Saúde: ["Farmácia", "Consultas", "Academia"],
    Lazer: ["Cinema", "Viagem", "Passeios"]
  },
  grupos: {},          // categoria -> "necessidade" | "desejo" (regra 50/30/20)
  guardarMensal: 0,    // quanto quer guardar por mês
  reservaMeses: 6,     // meses de gastos essenciais na reserva de emergência
  orcamentos: {},
  metas: [],
  desafios: [],
  desejos: [],
  emprestimos: []
};

const clone = (x) => JSON.parse(JSON.stringify(x));

function configuracaoPreenchida(cfg) {
  return cfg && cfg.apiKey && cfg.apiKey !== "COLE_AQUI" && cfg.projectId && cfg.projectId !== "seu-projeto";
}

export async function criarStore(firebaseConfig) {
  if (configuracaoPreenchida(firebaseConfig)) return await criarFirebaseStore(firebaseConfig);
  return criarLocalStore();
}

// ---------------------------------------------------------------------
//  FIREBASE
// ---------------------------------------------------------------------
async function criarFirebaseStore(firebaseConfig) {
  const [appMod, authMod, fs] = await Promise.all([
    import(`${BASE}/firebase-app.js`),
    import(`${BASE}/firebase-auth.js`),
    import(`${BASE}/firebase-firestore.js`)
  ]);

  const app = appMod.initializeApp(firebaseConfig);
  const auth = authMod.getAuth(app);
  auth.languageCode = "pt";

  // Cache local: abre mais rápido e funciona sem internet por um tempo
  let db;
  try {
    db = fs.initializeFirestore(app, {
      localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() })
    });
  } catch {
    db = fs.getFirestore(app);
  }

  let uid = null;
  const col = () => fs.collection(db, "users", uid, "lancamentos");
  const docConfig = () => fs.doc(db, "users", uid, "config", "geral");

  async function emLotes(itens, fn) {
    for (let i = 0; i < itens.length; i += 450) {
      const lote = fs.writeBatch(db);
      itens.slice(i, i + 450).forEach((it) => fn(lote, it));
      await lote.commit();
    }
  }

  return {
    modo: "firebase",

    onAuth(cb) {
      authMod.onAuthStateChanged(auth, (u) => {
        uid = u ? u.uid : null;
        cb(u ? { uid: u.uid, nome: u.displayName, email: u.email, foto: u.photoURL } : null);
      });
    },
    async login() {
      const provider = new authMod.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      await authMod.signInWithPopup(auth, provider);
    },
    async logout() { await authMod.signOut(auth); },

    // Escuta a coleção inteira em tempo real (sincroniza celular e computador)
    observar(cb, erro) {
      return fs.onSnapshot(col(),
        (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
        erro);
    },
    async adicionarVarios(lista) {
      await emLotes(lista, (lote, item) => lote.set(fs.doc(col()), { ...item, criadoEm: fs.serverTimestamp() }));
    },
    async atualizar(id, dados) {
      await fs.updateDoc(fs.doc(col(), id), { ...dados, alteradoEm: fs.serverTimestamp() });
    },
    async atualizarVarios(ids, dados) {
      await emLotes(ids, (lote, id) => lote.update(fs.doc(col(), id), { ...dados, alteradoEm: fs.serverTimestamp() }));
    },
    async removerVarios(ids) {
      await emLotes(ids, (lote, id) => lote.delete(fs.doc(col(), id)));
    },
    async lerConfig() {
      const snap = await fs.getDoc(docConfig());
      return snap.exists() ? { ...clone(CONFIG_PADRAO), ...snap.data() } : clone(CONFIG_PADRAO);
    },
    async salvarConfig(cfg) {
      await fs.setDoc(docConfig(), cfg);
    }
  };
}

// ---------------------------------------------------------------------
//  MODO DEMONSTRAÇÃO (localStorage)
// ---------------------------------------------------------------------
function criarLocalStore() {
  const CHAVE = "financas-demo-v3";
  const ler = () => { try { return JSON.parse(localStorage.getItem(CHAVE)) || null; } catch { return null; } };
  const gravar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch {} avisar(); };

  let dados = ler();
  if (!dados) { dados = exemplos(); try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch {} }

  let ouvinte = null;
  const avisar = () => ouvinte && setTimeout(() => ouvinte(clone(dados.lancamentos)), 0);
  const novoId = () => Math.random().toString(36).slice(2, 12);

  return {
    modo: "demo",
    onAuth(cb) { setTimeout(() => cb({ uid: "demo", nome: "Demonstração", email: "", foto: "" }), 30); },
    async login() {},
    async logout() {
      if (confirm("Modo demonstração: apagar os dados de exemplo e recomeçar?")) {
        localStorage.removeItem(CHAVE); location.reload();
      }
    },
    observar(cb) { ouvinte = cb; avisar(); return () => (ouvinte = null); },
    async adicionarVarios(lista) { lista.forEach((l) => dados.lancamentos.push({ ...clone(l), id: novoId() })); gravar(); },
    async atualizar(id, d) { const l = dados.lancamentos.find((x) => x.id === id); if (l) Object.assign(l, clone(d)); gravar(); },
    async atualizarVarios(ids, d) { dados.lancamentos.forEach((l) => ids.includes(l.id) && Object.assign(l, clone(d))); gravar(); },
    async removerVarios(ids) { dados.lancamentos = dados.lancamentos.filter((l) => !ids.includes(l.id)); gravar(); },
    async lerConfig() { return clone(dados.config); },
    async salvarConfig(cfg) { dados.config = clone(cfg); try { localStorage.setItem(CHAVE, JSON.stringify(dados)); } catch {} }
  };
}

// Dados de exemplo do modo demonstração
function exemplos() {
  const config = clone(CONFIG_PADRAO);
  config.contas[0].saldoInicial = 2500;
  config.contas[1].saldoInicial = 150;
  config.orcamentos = { Mercado: 900, Alimentação: 350, Lazer: 300 };
  config.metas = [
    { id: "m1", nome: "Reserva de emergência", alvo: 15000, guardado: 6200, prazo: "", reserva: true },
    { id: "m2", nome: "Viagem de férias", alvo: 6000, guardado: 1800, prazo: "" }
  ];
  config.guardarMensal = 500;
  const hojeD = new Date();
  const isoD = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const diasAtras = (n) => isoD(new Date(hojeD.getFullYear(), hojeD.getMonth(), hojeD.getDate() - n));
  config.desejos = [
    { id: "d1", nome: "Fone com cancelamento de ruído", preco: 1290, prioridade: "alta", link: "", obs: "Esperar a Black Friday", criadoEm: diasAtras(40) },
    { id: "d2", nome: "Cadeira de escritório", preco: 980, prioridade: "media", link: "", obs: "", criadoEm: diasAtras(20) },
    { id: "d3", nome: "Kindle", preco: 499, prioridade: "baixa", link: "", obs: "", criadoEm: diasAtras(5) }
  ];
  config.emprestimos = [
    { id: "e1", direcao: "me-deve", pessoa: "Lucas", valor: 300, pago: 100, data: diasAtras(35), lembrete: diasAtras(2), obs: "Ingresso do show", quitado: false },
    { id: "e2", direcao: "eu-devo", pessoa: "Mariana", valor: 120, pago: 0, data: diasAtras(10), lembrete: "", obs: "Rachei o jantar", quitado: false }
  ];
  config.desafios = [
    { id: "x1", tipo: "semanas52", nome: "Desafio das 52 semanas", base: 5, inicio: diasAtras(70), feitas: [1, 2, 3, 4, 5, 6, 7, 8, 9] },
    { id: "x2", tipo: "dias", nome: "30 dias sem delivery", dias: 30, inicio: diasAtras(12), marcados: { "1": "ok", "2": "ok", "3": "ok", "4": "falhou", "5": "ok", "6": "ok", "7": "ok", "8": "ok", "9": "ok", "10": "ok", "11": "ok" } },
    { id: "x3", tipo: "categoria", nome: "Gastar menos com Alimentação", categoria: "Alimentação", reducao: 20 }
  ];

  const hoje = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const lancamentos = [];
  const add = (offsetMes, dia, l) => {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() + offsetMes, dia);
    const data = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const passou = new Date(d.getFullYear(), d.getMonth(), d.getDate()) <= new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
    lancamentos.push({ id: Math.random().toString(36).slice(2, 12), data, mes: data.slice(0, 7), pago: passou, ...l });
  };
  const cartao = (offsetMes, dia, descricao, valor, categoria, subcategoria = null) => {
    // compra no cartão: entra na fatura do mês seguinte ao fechamento
    const d = new Date(hoje.getFullYear(), hoje.getMonth() + offsetMes, dia);
    const fechMes = dia < 3 ? 0 : 1;
    const f = new Date(d.getFullYear(), d.getMonth() + fechMes, 1);
    const fatura = `${f.getFullYear()}-${pad(f.getMonth() + 1)}`;
    const venc = new Date(f.getFullYear(), f.getMonth(), 10);
    const paga = venc < hoje;
    const data = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    if (d > hoje) return;
    lancamentos.push({ id: Math.random().toString(36).slice(2, 12), tipo: "despesa", descricao, valor, categoria, subcategoria,
      contaId: "cartao", data, mes: fatura, fatura, pago: paga, ...(paga ? { pagoCom: "conta-corrente" } : {}) });
  };

  for (let m = -6; m <= 1; m++) {
    add(m, 5, { tipo: "receita", descricao: "Salário", valor: 5200, categoria: "Salário", contaId: "conta-corrente" });
    if (m % 2 === 0) add(m, 18, { tipo: "receita", descricao: "Trabalho extra", valor: 650 + m * 20, categoria: "Freelance / Vendas", contaId: "conta-corrente" });
    add(m, 10, { tipo: "despesa", descricao: "Aluguel", valor: 1450, categoria: "Moradia", subcategoria: "Aluguel", contaId: "conta-corrente" });
    add(m, 15, { tipo: "despesa", descricao: "Energia", valor: 165 + ((m * 13) % 40), categoria: "Moradia", subcategoria: "Energia", contaId: "conta-corrente" });
    add(m, 25, { tipo: "despesa", descricao: "Academia", valor: 99.9, categoria: "Saúde", subcategoria: "Academia", contaId: "conta-corrente" });
    add(m, 7, { tipo: "transferencia", descricao: "Saque", valor: 200, contaId: "conta-corrente", destinoId: "carteira" });
    add(m, 12, { tipo: "despesa", descricao: "Feira", valor: 120, categoria: "Mercado", contaId: "carteira" });
    cartao(m, 8, "Supermercado", 640 + ((m * 37) % 90), "Mercado");
    cartao(m, 14, "Restaurante", 180 + ((m * 17) % 80), "Alimentação", "Restaurante");
    cartao(m, 20, "Combustível", 300 + ((m * 21) % 60), "Transporte", "Combustível");
    cartao(m, 17, "Delivery", 70 + ((m * 11) % 30), "Alimentação", "Delivery");
    cartao(m, 2, "Streaming e música", m >= 0 ? 64.9 : 59.8, "Assinaturas");
    cartao(m, 6, "Armazenamento na nuvem", 9.9, "Assinaturas");
    add(m, 20, { tipo: "despesa", descricao: "Internet", valor: 119.9, categoria: "Moradia", subcategoria: "Internet", contaId: "conta-corrente" });
    cartao(m, 23, "Cinema", 90, "Lazer");
  }
  return { config, lancamentos };
}
