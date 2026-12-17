// =====================================================================
//  MINHAS FINANÇAS — lógica da tela
// =====================================================================
import { firebaseConfig, emailsPermitidos } from "./firebase-config.js";
import { criarStore, CONFIG_PADRAO } from "./store.js";
import { lerExtrato } from "./importar.js";

// ---------------------------------------------------------------------
//  Utilitários
// ---------------------------------------------------------------------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const fmt = (v) => (estado.privado ? "R$ •••••" : brl.format(v || 0));
const fmtCurto = (v) => (estado.privado ? "•••" : new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 }).format(v));
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const soma = (lista) => lista.reduce((t, l) => t + (Number(l.valor) || 0), 0);
const media = (lista) => (lista.length ? lista.reduce((a, b) => a + b, 0) / lista.length : 0);
const arred = (v) => Math.round(v * 100) / 100;
const pad = (n) => String(n).padStart(2, "0");
const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const plural = (n, s, p) => `${n} ${n === 1 ? s : p}`;
const ic = (nome, cls = "") => `<i data-lucide="${nome}"${cls ? ` class="${cls}"` : ""}></i>`;
const icones = () => { if (window.lucide) window.lucide.createIcons(); };

const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hojeISO = () => iso(new Date());
const mesDeHoje = () => hojeISO().slice(0, 7);
const partes = (s) => s.split("-").map(Number);

function somarMes(mes, n) {
  const [y, m] = partes(mes);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}
function dataMaisMeses(data, n) {
  const [y, m, d] = partes(data);
  const ultimoDia = new Date(y, m + n, 0).getDate();
  return iso(new Date(y, m - 1 + n, Math.min(d, ultimoDia)));
}
function dataMaisDias(data, n) {
  const [y, m, d] = partes(data);
  return iso(new Date(y, m - 1, d + n));
}
function diasEntre(a, b) {
  const [y1, m1, d1] = partes(a), [y2, m2, d2] = partes(b);
  return Math.round((new Date(y2, m2 - 1, d2) - new Date(y1, m1 - 1, d1)) / 86400000);
}
function fimDoMes(mes) {
  const [y, m] = partes(mes);
  return `${mes}-${pad(new Date(y, m, 0).getDate())}`;
}
function diaNoMes(mes, dia) {
  const [y, m] = partes(mes);
  return `${mes}-${pad(Math.min(dia, new Date(y, m, 0).getDate()))}`;
}
function nomeMes(mes, curto = false) {
  const [y, m] = partes(mes);
  const dt = new Date(y, m - 1, 1);
  if (curto) return dt.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "") + "/" + String(y).slice(2);
  return dt.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }).replace(" de ", " ");
}
const soNomeMes = (mes) => nomeMes(mes).split(" ")[0];
function nomeDia(data) {
  const [y, m, d] = partes(data);
  const t = new Date(y, m - 1, d).toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" });
  return t.charAt(0).toUpperCase() + t.slice(1);
}
const dataBR = (data) => { const [y, m, d] = partes(data); return `${pad(d)}/${pad(m)}/${y}`; };
const diaMes = (data) => { const [, m, d] = partes(data); return `${pad(d)}/${pad(m)}`; };
const diaDaSemana = (data) => { const [y, m, d] = partes(data); return new Date(y, m - 1, d).getDay(); };
const NOMES_SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const semParcela = (d) => (d || "").replace(/\s*\(\d+\/\d+\)$/, "").trim();

const CORES = ["#0F172A", "#10B981", "#3B82F6", "#F59E0B", "#EF4444", "#8B5CF6", "#14B8A6", "#EC4899", "#64748B", "#84CC16", "#CBD5E1"];
const TIPOS_CONTA = { banco: "Conta bancária", poupanca: "Poupança", carteira: "Dinheiro / carteira", investimento: "Investimento" };
const ICONE_CONTA = { banco: "landmark", poupanca: "piggy-bank", carteira: "banknote", investimento: "trending-up", cartao: "credit-card" };

const ICONES_CAT = [
  [/aluguel|condom|morad|casa/i, "house", "azul"],
  [/energia|luz/i, "zap", "amarelo"],
  [/internet|wi-?fi/i, "wifi", "azul"],
  [/água|agua/i, "droplet", "azul"],
  [/mercado|feira/i, "shopping-cart", "verde"],
  [/delivery|ifood/i, "bike", "amarelo"],
  [/restaur|aliment|lanche/i, "utensils", "amarelo"],
  [/combust|uber|transp|carro|ônibus|onibus/i, "car", "azul"],
  [/academia/i, "dumbbell", "vermelho"],
  [/saúde|saude|farm|médic|medic|consult/i, "heart-pulse", "vermelho"],
  [/educa|curso|escola|faculdade|livro/i, "graduation-cap", "roxo"],
  [/streaming|música|musica|assinatura|nuvem/i, "tv", "roxo"],
  [/cinema|lazer|viagem|passeio|show/i, "party-popper", "roxo"],
  [/compra|roupa|loja/i, "shopping-bag", "amarelo"],
  [/imposto|taxa|iptu|ipva/i, "receipt", "cinza"],
  [/salário|salario/i, "briefcase", "verde"],
  [/freela|venda|extra/i, "store", "verde"],
  [/invest|rendimento/i, "trending-up", "verde"],
  [/reembolso|pix recebido/i, "undo-2", "verde"]
];
function iconeLanc(l) {
  if (l.tipo === "transferencia") return ["arrow-left-right", "azul"];
  const texto = [l.subcategoria, l.descricao, l.categoria].filter(Boolean).join(" ");
  for (const [re, nome, cor] of ICONES_CAT) if (re.test(texto)) return [nome, cor];
  return l.tipo === "receita" ? ["arrow-down-left", "verde"] : ["circle-dollar-sign", "cinza"];
}
const icLanc = (l) => { const [n, c] = iconeLanc(l); return `<span class="ic-cat ${c}">${ic(n)}</span>`; };

// Preferências deste aparelho (ficam no navegador)
const pref = {
  ler: (k) => { try { return localStorage.getItem("financas-" + k); } catch { return null; } },
  gravar: (k, v) => { try { localStorage.setItem("financas-" + k, v); } catch {} },
  apagar: (k) => { try { localStorage.removeItem("financas-" + k); } catch {} }
};

// ---------------------------------------------------------------------
//  Estado
// ---------------------------------------------------------------------
const estado = {
  privado: pref.ler("privado") === "1",
  store: null,
  usuario: null,
  mes: mesDeHoje(),
  todos: [],          // lançamentos ativos
  lixeira: [],        // lançamentos excluídos (até 30 dias)
  cfg: null,
  aba: "resumo",
  vista: "lista",
  dia: null,
  anoRel: Number(mesDeHoje().slice(0, 4)),
  faturaAberta: null,
  selecionando: false,
  selecionados: new Set(),
  catAberta: null,
  graficos: {},
  pararDeOuvir: null,
  primeiraCarga: true
};

const TITULOS = {
  resumo: ["Visão geral", "Como está o seu mês"],
  lancamentos: ["Lançamentos", "Receitas, despesas e transferências"],
  contas: ["Contas e cartões", "Saldos, faturas e limites"],
  relatorios: ["Relatórios", "Tendências, projeções e hábitos"],
  metas: ["Metas e desafios", "Para onde o seu dinheiro vai crescer"],
  desejos: ["Lista de desejos", "O que você quer comprar, com calma"],
  emprestimos: ["Quem me deve", "Dinheiro emprestado e a pagar"],
  ajustes: ["Ajustes", "Categorias, segurança e dados"]
};

// ---------------------------------------------------------------------
//  Contas, cartões e faturas
// ---------------------------------------------------------------------
const contas = () => estado.cfg?.contas || [];
const contaPorId = (id) => contas().find((c) => c.id === id);
const nomeConta = (id) => contaPorId(id)?.nome || "—";
const contasCaixa = () => contas().filter((c) => c.tipo !== "cartao");
const cartoes = () => contas().filter((c) => c.tipo === "cartao");
const ehCompraCartao = (l) => l.tipo === "despesa" && !!l.fatura;

function calcFatura(cartao, data) {
  const fech = Number(cartao.fechamento) || 1;
  const venc = Number(cartao.vencimento) || 10;
  const dia = partes(data)[2];
  const mesFechamento = dia < fech ? data.slice(0, 7) : somarMes(data.slice(0, 7), 1);
  return venc > fech ? mesFechamento : somarMes(mesFechamento, 1);
}
const vencimentoFatura = (c, fatura) => diaNoMes(fatura, Number(c.vencimento) || 10);
function fechamentoFatura(c, fatura) {
  const fech = Number(c.fechamento) || 1, venc = Number(c.vencimento) || 10;
  return diaNoMes(venc > fech ? fatura : somarMes(fatura, -1), fech);
}
const comprasDaFatura = (cartaoId, fatura) => estado.todos.filter((l) => l.contaId === cartaoId && l.fatura === fatura && l.tipo === "despesa");

function statusFatura(c, fatura, itens) {
  if (!itens.length) return { cod: "cinza", txt: "Sem compras" };
  if (itens.every((l) => l.pago)) return { cod: "verde", txt: "Paga" };
  const hoje = hojeISO();
  if (hoje > vencimentoFatura(c, fatura)) return { cod: "vermelho", txt: "Vencida" };
  if (hoje >= fechamentoFatura(c, fatura)) return { cod: "amarelo", txt: "Fechada" };
  return { cod: "azul", txt: "Aberta" };
}

function saldoConta(id) {
  const c = contaPorId(id);
  let s = Number(c?.saldoInicial) || 0;
  for (const l of estado.todos) {
    if (!l.pago) continue;
    const v = Number(l.valor) || 0;
    if (l.tipo === "receita" && l.contaId === id) s += v;
    else if (l.tipo === "despesa" && !l.fatura && l.contaId === id) s -= v;
    else if (l.tipo === "despesa" && l.fatura && l.pagoCom === id) s -= v;
    else if (l.tipo === "transferencia") {
      if (l.contaId === id) s -= v;
      if (l.destinoId === id) s += v;
    }
  }
  return arred(s);
}

function pendenteAte(id, ate, desde = "") {
  let s = 0;
  for (const l of estado.todos) {
    if (l.pago || l.fatura || l.data > ate || (desde && l.data <= desde)) continue;
    const v = Number(l.valor) || 0;
    if (l.tipo === "receita" && l.contaId === id) s += v;
    else if (l.tipo === "despesa" && l.contaId === id) s -= v;
    else if (l.tipo === "transferencia") {
      if (l.contaId === id) s -= v;
      if (l.destinoId === id) s += v;
    }
  }
  return s;
}

function faturasEmAberto() {
  const mapa = {};
  for (const l of estado.todos) {
    if (!ehCompraCartao(l) || l.pago) continue;
    const c = contaPorId(l.contaId);
    if (!c) continue;
    const k = l.contaId + "|" + l.fatura;
    mapa[k] ??= { cartao: c, fatura: l.fatura, total: 0, venc: vencimentoFatura(c, l.fatura) };
    mapa[k].total += Number(l.valor) || 0;
  }
  return Object.values(mapa);
}

function saldoPrevistoFimDoMes(mes) {
  const caixa = contasCaixa();
  const fim = fimDoMes(mes);
  const saldo = caixa.reduce((t, c) => t + saldoConta(c.id), 0);
  const faturas = faturasEmAberto().filter((f) => f.venc <= fim).reduce((t, f) => t + f.total, 0);
  return saldo + caixa.reduce((t, c) => t + pendenteAte(c.id, fim), 0) - faturas;
}

// ---------------------------------------------------------------------
//  Telas, avisos e erros
// ---------------------------------------------------------------------
function mostrar(tela) {
  $("#tela-carregando").hidden = tela !== "carregando";
  $("#tela-login").hidden = tela !== "login";
  $("#app").hidden = tela !== "app";
}

let toastTimer;
function toast(msg, acao = null) {
  const t = $("#toast");
  $("#toast-texto").textContent = msg;
  const b = $("#toast-acao");
  b.hidden = !acao;
  if (acao) {
    b.textContent = acao.txt;
    b.onclick = () => { t.hidden = true; acao.fn(); };
  }
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), acao ? 6000 : 3200);
}

function mensagemErro(e) {
  const c = e?.code || "";
  if (c.includes("unauthorized-domain")) return "Este endereço não está autorizado no Firebase. Vá em Authentication > Configurações > Domínios autorizados e adicione o domínio do site.";
  if (c.includes("popup-blocked")) return "O navegador bloqueou a janela de login. Libere pop-ups para este site e tente de novo.";
  if (c.includes("operation-not-allowed")) return "O login com Google não está ativado no Firebase (Authentication > Método de login).";
  if (c.includes("permission-denied")) return "Sem permissão no Firestore. Confira se publicou as regras do arquivo firestore.rules.";
  if (c.includes("unavailable")) return "Sem conexão com o Firebase no momento.";
  return e?.message || "Algo deu errado.";
}

function mostrarErroLogin(msg) {
  const el = $("#login-erro");
  el.textContent = msg;
  el.hidden = false;
}

// ---------------------------------------------------------------------
//  Início
// ---------------------------------------------------------------------
async function iniciar() {
  icones();
  try {
    estado.store = await criarStore(firebaseConfig);
  } catch (e) {
    console.error(e);
    mostrar("login");
    $("#btn-login").disabled = true;
    mostrarErroLogin("Não foi possível carregar o Firebase. Verifique a internet e os dados em js/firebase-config.js.");
    return;
  }
  $("#aviso-demo").hidden = estado.store.modo !== "demo";

  estado.store.onAuth(async (usuario) => {
    if (estado.pararDeOuvir) { estado.pararDeOuvir(); estado.pararDeOuvir = null; }
    if (!usuario) { mostrar("login"); return; }

    if (emailsPermitidos.length && !emailsPermitidos.includes(usuario.email)) {
      await estado.store.logout();
      mostrar("login");
      mostrarErroLogin(`A conta ${usuario.email} não tem acesso a este site.`);
      return;
    }

    estado.usuario = usuario;
    const foto = $("#usuario-foto");
    foto.hidden = !usuario.foto;
    $("#usuario-avatar").hidden = !!usuario.foto;
    if (usuario.foto) foto.src = usuario.foto;
    $("#usuario-nome").textContent = usuario.nome || "Você";
    $("#usuario-email").textContent = usuario.email || (estado.store.modo === "demo" ? "Modo demonstração" : "");
    $("#btn-sair").title = estado.store.modo === "demo" ? "Recomeçar demonstração" : "Sair";

    try { estado.cfg = await estado.store.lerConfig(); }
    catch (e) { toast(mensagemErro(e)); estado.cfg = structuredClone(CONFIG_PADRAO); }
    for (const [k, v] of Object.entries(CONFIG_PADRAO)) estado.cfg[k] ??= structuredClone(v);

    mostrar("app");
    verificarBloqueio();
    estado.pararDeOuvir = estado.store.observar(
      (lista) => {
        estado.todos = lista.filter((l) => !l.excluidoEm);
        estado.lixeira = lista.filter((l) => l.excluidoEm);
        limparLixeiraAntiga();
        renderAtivo();
        if (estado.primeiraCarga) { estado.primeiraCarga = false; talvezMostrarRetrospectiva(); }
      },
      (e) => toast(mensagemErro(e))
    );
  });
}

async function salvarCfg(msg) {
  try {
    await estado.store.salvarConfig(estado.cfg);
    renderAtivo();
    if (msg) toast(msg);
  } catch (e) { toast(mensagemErro(e)); }
}

// ---------------------------------------------------------------------
//  Navegação
// ---------------------------------------------------------------------
const RENDER = {};

function renderAtivo() {
  if (!estado.cfg) return;
  $("#mes-atual").textContent = nomeMes(estado.mes);
  const [t, s] = TITULOS[estado.aba];
  $("#titulo-pagina").textContent = t;
  $("#subtitulo-pagina").textContent = s;
  RENDER[estado.aba]();
  atualizarBadges();
  icones();
}

function irPara(aba) {
  estado.aba = aba;
  if (aba !== "lancamentos") sairSelecao(false);
  $$(".menu-item").forEach((b) => b.classList.toggle("ativa", b.dataset.aba === aba));
  $$(".painel").forEach((p) => (p.hidden = p.id !== `aba-${aba}`));
  fecharMenu();
  renderAtivo();
  window.scrollTo({ top: 0 });
}

function mudarMes(novo) {
  estado.mes = novo;
  estado.dia = null;
  estado.faturaAberta = estado.faturaAberta ? { ...estado.faturaAberta, fatura: novo } : null;
  renderAtivo();
}

function abrirMenu() { $("#sidebar").classList.add("aberta"); $("#sidebar-fundo").hidden = false; }
function fecharMenu() { $("#sidebar").classList.remove("aberta"); $("#sidebar-fundo").hidden = true; }

function atualizarBadges() {
  const hoje = hojeISO();
  const n = (estado.cfg.emprestimos || []).filter((e) => !e.quitado && e.direcao === "me-deve" && e.lembrete && e.lembrete <= hoje).length;
  const b = $("#badge-emprestimos");
  b.hidden = !n;
  b.textContent = n;
}

function variacaoChip(atual, anterior, maiorEhBom) {
  if (!anterior || estado.privado) return "";
  const v = (atual - anterior) / anterior;
  if (Math.abs(v) < 0.005) return "";
  const bom = maiorEhBom ? v > 0 : v < 0;
  return `<span class="var-chip ${bom ? "bom" : "ruim"}">${ic(v > 0 ? "trending-up" : "trending-down")}${Math.abs(Math.round(v * 100))}%</span>`;
}

// ---------------------------------------------------------------------
//  VISÃO GERAL
// ---------------------------------------------------------------------
const doMesSemTransf = (mes) => estado.todos.filter((l) => l.mes === mes && l.tipo !== "transferencia");
function totaisDoMes(mes) {
  const l = doMesSemTransf(mes);
  return [arred(soma(l.filter((x) => x.tipo === "receita"))), arred(soma(l.filter((x) => x.tipo === "despesa")))];
}

RENDER.resumo = function renderResumo() {
  const doMes = doMesSemTransf(estado.mes);
  const rec = doMes.filter((l) => l.tipo === "receita");
  const des = doMes.filter((l) => l.tipo === "despesa");
  const tRec = soma(rec), tDes = soma(des), res = tRec - tDes;
  const [recAnt, desAnt] = totaisDoMes(somarMes(estado.mes, -1));

  $("#tot-receitas").textContent = fmt(tRec);
  $("#var-receitas").innerHTML = variacaoChip(tRec, recAnt, true);
  const aReceber = soma(rec.filter((l) => !l.pago));
  $("#sub-receitas").textContent = aReceber > 0 ? `${fmt(aReceber)} a receber` : "vs. mês anterior";

  $("#tot-despesas").textContent = fmt(tDes);
  $("#var-despesas").innerHTML = variacaoChip(tDes, desAnt, false);
  const aPagar = soma(des.filter((l) => !l.pago && !l.fatura));
  $("#sub-despesas").textContent = aPagar ? `${fmt(aPagar)} a pagar` : "vs. mês anterior";

  const elRes = $("#tot-resultado");
  elRes.textContent = fmt(res);
  elRes.className = "kpi-valor " + (res > 0 ? "positivo" : res < 0 ? "negativo" : "");
  $("#sub-resultado").textContent = tRec > 0
    ? (res >= 0 ? `Sobrou ${Math.round((res / tRec) * 100)}% do que entrou` : `Gastou ${Math.round((-res / tRec) * 100)}% a mais do que entrou`)
    : "Receitas menos despesas";

  const saldo = contasCaixa().reduce((t, c) => t + saldoConta(c.id), 0);
  $("#tot-saldo").textContent = fmt(saldo);
  $("#sub-saldo").textContent = estado.mes >= mesDeHoje()
    ? `Previsto no fim de ${soNomeMes(estado.mes)}: ${fmt(saldoPrevistoFimDoMes(estado.mes))}`
    : "Saldo de hoje, somando as contas";

  renderGastoDiario(tRec, tDes);
  renderRegraResumo();
  renderAlertas();
  renderVencimentos();
  renderOrcamentos(des);
  renderCategorias(des, tDes);
  const meses = Array.from({ length: 6 }, (_, i) => somarMes(estado.mes, i - 5));
  const t = meses.map(totaisDoMes);
  graficoBarras("meses", $("#graf-meses"), meses.map((m) => nomeMes(m, true)), t.map((x) => x[0]), t.map((x) => x[1]));
};

// Quanto ainda dá para gastar por dia sem estourar o mês
function renderGastoDiario(tRec, tDes) {
  const box = $("#gasto-diario");
  const atual = mesDeHoje(), mes = estado.mes;
  const guardar = Number(estado.cfg.guardarMensal) || 0;
  const livre = tRec - tDes - guardar;
  const diasMes = partes(fimDoMes(mes))[2];
  const diasRestantes = mes === atual ? diasMes - partes(hojeISO())[2] + 1 : mes > atual ? diasMes : 0;

  let titulo, grande, texto;
  if (mes < atual) {
    titulo = `Fechamento de ${soNomeMes(mes)}`;
    grande = fmt(tRec - tDes);
    texto = tRec - tDes >= 0 ? "foi o que sobrou no mês" : "foi o que faltou no mês";
  } else if (livre <= 0) {
    titulo = "Quanto posso gastar por dia";
    grande = "Sem folga";
    texto = `As despesas lançadas${guardar ? " e o que quer guardar" : ""} já passam as receitas em ${fmt(-livre)}.`;
  } else {
    titulo = mes === atual ? "Quanto posso gastar por dia" : `Folga prevista para ${soNomeMes(mes)}`;
    grande = fmt(livre / diasRestantes);
    texto = mes === atual ? `por dia, pelos próximos ${plural(diasRestantes, "dia", "dias")}, sem estourar o mês` : "por dia, se nada mais for lançado";
  }
  const usado = tRec - guardar > 0 ? Math.min(100, (tDes / (tRec - guardar)) * 100) : 100;
  box.innerHTML = `<div class="gasto-dia">
    <div class="grid gap-1">
      <span class="rotulo">${ic("wallet-cards")} ${titulo}</span>
      <span class="grande ${livre <= 0 && mes >= atual ? "text-red-300" : ""}">${grande}</span>
      <span class="sub">${texto}</span>
    </div>
    <div class="detalhes">
      <div><span>Receitas do mês</span><b>${fmt(tRec)}</b></div>
      <div><span>Despesas lançadas</span><b>${fmt(tDes)}</b></div>
      <div><span>Para guardar</span><b>${guardar ? fmt(guardar) : `<button class="btn-link text-white" data-ir="ajustes">definir</button>`}</b></div>
      <div class="barra mt-1"><div style="width:${usado}%"></div></div>
    </div>
  </div>`;
}

// ---------- Regra 50/30/20 ----------
const PADRAO_NECESSIDADE = /morad|mercado|transp|saúde|saude|educa|imposto|taxa|aluguel|energia|água|agua/i;
const grupoDe = (cat) => estado.cfg.grupos?.[cat] || (PADRAO_NECESSIDADE.test(cat || "") ? "necessidade" : "desejo");

function regraDoMes(mes) {
  const doMes = doMesSemTransf(mes);
  const rec = soma(doMes.filter((l) => l.tipo === "receita"));
  let nec = 0, des = 0;
  doMes.filter((l) => l.tipo === "despesa").forEach((l) => (grupoDe(l.categoria) === "necessidade" ? (nec += Number(l.valor)) : (des += Number(l.valor))));
  const pou = Math.max(0, rec - nec - des);
  const pct = (v) => (rec ? (v / rec) * 100 : 0);
  return { rec, nec, des, pou, pNec: pct(nec), pDes: pct(des), pPou: pct(pou) };
}

const REGRA = [
  { k: "nec", p: "pNec", nome: "Necessidades", alvo: 50, cor: "#0F172A", dica: "moradia, mercado, transporte, saúde" },
  { k: "des", p: "pDes", nome: "Desejos", alvo: 30, cor: "#F59E0B", dica: "lazer, restaurantes, compras, assinaturas" },
  { k: "pou", p: "pPou", nome: "Poupança", alvo: 20, cor: "#10B981", dica: "o que sobra para guardar e investir" }
];

function renderRegraResumo() {
  const r = regraDoMes(estado.mes);
  const box = $("#regra-resumo");
  if (!r.rec) {
    box.innerHTML = `<div class="card-topo"><h2>${ic("chart-pie")} Regra 50/30/20</h2></div><p class="vazio">Lance as receitas do mês para ver a divisão.</p>`;
    return;
  }
  box.innerHTML = `<div class="card-topo"><h2>${ic("chart-pie")} Regra 50/30/20</h2><button class="btn-link" data-ir="relatorios">Detalhes</button></div>
    <div class="regra-barra">${REGRA.map((g) => `<div style="width:${Math.min(100, r[g.p])}%;background:${g.cor}"></div>`).join("")}</div>
    <div class="regra-legenda">${REGRA.map((g) => {
      const ok = g.k === "pou" ? r[g.p] >= g.alvo : r[g.p] <= g.alvo;
      return `<div class="regra-linha"><span class="bolinha" style="background:${g.cor}"></span>
        <span>${g.nome}<small>ideal ${g.k === "pou" ? "pelo menos" : "até"} ${g.alvo}%</small></span>
        <span class="dir ${ok ? "positivo" : "negativo"}">${Math.round(r[g.p])}%</span></div>`;
    }).join("")}</div>`;
}

// ---------- Avisos inteligentes ----------
function gastoPorCategoria(filtro) {
  const r = {};
  estado.todos.forEach((l) => {
    if (l.tipo === "despesa" && filtro(l)) { const c = l.categoria || "Sem categoria"; r[c] = (r[c] || 0) + Number(l.valor); }
  });
  return r;
}

function renderAlertas() {
  const box = $("#alertas");
  const hoje = hojeISO(), atual = mesDeHoje(), mes = estado.mes;
  const al = [];
  const add = (nivel, html, acao = null) => al.push({ nivel, html, acao });

  if (mes === atual) {
    const venc = estado.todos.filter((l) => !l.pago && !l.fatura && l.tipo === "despesa" && l.data < hoje);
    const fat = faturasEmAberto().filter((f) => f.venc < hoje);
    const n = venc.length + fat.length;
    if (n) add("alto", `Você tem <b>${plural(n, "conta vencida", "contas vencidas")}</b> somando <b>${fmt(soma(venc) + fat.reduce((t, f) => t + f.total, 0))}</b>.`);
  }
  if (mes >= atual && contasCaixa().length) {
    const prev = saldoPrevistoFimDoMes(mes);
    if (prev < 0) add("alto", `Pelas contas lançadas, o saldo fica <b>negativo em ${fmt(-prev)}</b> no fim de ${soNomeMes(mes)}.`);
  }
  const [rec, des] = totaisDoMes(mes);
  if (rec > 0 && des > rec) add("alto", `As despesas de ${soNomeMes(mes)} passam as receitas em <b>${fmt(des - rec)}</b>.`);

  const orc = estado.cfg.orcamentos || {};
  const gastoMes = gastoPorCategoria((l) => l.mes === mes);
  const diasRestantes = mes === atual ? partes(fimDoMes(mes))[2] - partes(hoje)[2] : 0;
  for (const [cat, lim] of Object.entries(orc)) {
    const g = gastoMes[cat] || 0;
    if (!(lim > 0)) continue;
    if (g > lim) add("alto", `Passou <b>${fmt(g - lim)}</b> do limite de <b>${esc(cat)}</b>.`, { txt: "Ver gastos", cat });
    else if (g >= lim * 0.8 && diasRestantes >= 5) add("medio", `Já usou <b>${Math.round((g / lim) * 100)}%</b> do limite de <b>${esc(cat)}</b> e ainda faltam ${diasRestantes} dias.`, { txt: "Ver gastos", cat });
  }

  const anteriores = [1, 2, 3].map((i) => gastoPorCategoria((l) => l.mes === somarMes(mes, -i)));
  Object.entries(gastoMes)
    .map(([cat, g]) => {
      const hist = anteriores.map((h) => h[cat] || 0).filter((v) => v > 0);
      if (hist.length < 2) return null;
      const m = media(hist);
      return { cat, g, m, pct: (g - m) / m };
    })
    .filter((x) => x && x.pct >= 0.25 && x.g - x.m >= 50 && !(orc[x.cat] > 0 && x.g > orc[x.cat]))
    .sort((a, b) => b.g - b.m - (a.g - a.m))
    .slice(0, 2)
    .forEach((x) => add("medio", `<b>${esc(x.cat)}</b> está ${Math.round(x.pct * 100)}% acima da sua média dos últimos 3 meses (${fmt(x.g)} contra ${fmt(x.m)}).`, { txt: "Ver gastos", cat: x.cat }));

  const fixos = nomesFixos();
  if (mes === atual) {
    const dia = partes(hoje)[2], diasMes = partes(fimDoMes(mes))[2];
    if (dia >= 5 && dia < diasMes) {
      const proj = (gastoVariavel(mes, dia, fixos) / dia) * diasMes;
      const hist = [1, 2, 3].map((i) => gastoVariavel(somarMes(mes, -i), 0, fixos)).filter((v) => v > 0);
      const m = media(hist);
      if (hist.length >= 2 && proj > m * 1.15 && proj - m > 100)
        add("medio", `No ritmo atual, os gastos do dia a dia devem fechar o mês perto de <b>${fmt(proj)}</b>, acima da sua média de ${fmt(m)}.`);
    }
  }

  cartoes().forEach((c) => {
    const lim = Number(c.limite) || 0;
    if (!lim) return;
    const usado = soma(estado.todos.filter((l) => l.contaId === c.id && l.fatura && !l.pago));
    if (usado > lim) add("alto", `O cartão <b>${esc(c.nome)}</b> passou do limite em ${fmt(usado - lim)}.`);
    else if (usado / lim >= 0.9) add("medio", `O cartão <b>${esc(c.nome)}</b> está com só ${fmt(lim - usado)} de limite livre.`);
  });

  (estado.cfg.emprestimos || []).filter((e) => !e.quitado && e.direcao === "me-deve" && e.lembrete && e.lembrete <= hoje).slice(0, 2)
    .forEach((e) => add("info", `Hora de cobrar <b>${esc(e.pessoa)}</b>: faltam ${fmt(e.valor - (e.pago || 0))}.`, { txt: "Ver", ir: "emprestimos" }));

  recorrentes()
    .filter((r) => r.fixo && r.variacao >= 0.03 && r.ultimoMes >= somarMes(atual, -1))
    .slice(0, 2)
    .forEach((r) => add("info", `<b>${esc(r.nome)}</b> ficou ${Math.round(r.variacao * 100)}% mais cara: de ${fmt(r.anterior)} para ${fmt(r.valor)}.`, { txt: "Ver assinaturas", ir: "relatorios" }));

  if (!al.some((a) => a.nivel === "alto") && rec > 0 && rec - des >= rec * 0.2)
    add("bom", `Mandou bem: está sobrando <b>${Math.round(((rec - des) / rec) * 100)}%</b> do que entrou em ${soNomeMes(mes)}. Que tal mandar uma parte para uma meta?`, { txt: "Ver metas", ir: "metas" });

  const ordem = { alto: 0, medio: 1, info: 2, bom: 3 };
  const icone = { alto: "circle-alert", medio: "triangle-alert", info: "info", bom: "circle-check" };
  const lista = al.sort((a, b) => ordem[a.nivel] - ordem[b.nivel]).slice(0, 6);
  box.hidden = !lista.length;
  box.innerHTML = lista.map((a) => `
    <div class="alerta-card ${a.nivel}"><span class="ic">${ic(icone[a.nivel])}</span>
      <div>${a.html}${a.acao ? `<br><button class="btn-link" ${a.acao.cat ? `data-filtrar-cat="${esc(a.acao.cat)}"` : `data-ir="${a.acao.ir}"`}>${a.acao.txt}</button>` : ""}</div>
    </div>`).join("");
}

function gastoVariavel(mes, ateDia, fixos) {
  return soma(estado.todos.filter((l) =>
    l.tipo === "despesa" && !l.grupo && l.data.startsWith(mes) && (!ateDia || partes(l.data)[2] <= ateDia) &&
    !fixos.has(semParcela(l.descricao).toLowerCase())));
}
const nomesFixos = () => new Set(recorrentes().filter((r) => r.fixo || r.meses >= 5).map((r) => r.nome.toLowerCase()));

// ---------- Vencimentos ----------
function renderVencimentos() {
  const hoje = hojeISO(), limite = dataMaisDias(hoje, 14);
  const itens = estado.todos
    .filter((l) => !l.pago && !l.fatura && l.data <= limite)
    .map((l) => ({ tipo: l.tipo, desc: l.descricao, valor: l.valor, data: l.data, id: l.id, l,
                   extra: l.tipo === "transferencia" ? `${nomeConta(l.contaId)} → ${nomeConta(l.destinoId)}` : nomeConta(l.contaId) }));
  faturasEmAberto().filter((f) => f.venc <= limite).forEach((f) => itens.push({
    tipo: "fatura", desc: `Fatura ${f.cartao.nome}`, valor: f.total, data: f.venc, cartaoId: f.cartao.id, fatura: f.fatura, extra: nomeMes(f.fatura, true)
  }));
  itens.sort((a, b) => a.data.localeCompare(b.data));

  const grupos = [
    ["Vencidos", itens.filter((i) => i.data < hoje), "vermelho"],
    ["Hoje", itens.filter((i) => i.data === hoje), ""],
    ["Próximos dias", itens.filter((i) => i.data > hoje), ""]
  ].filter((g) => g[1].length);

  const box = $("#lista-vencimentos");
  if (!grupos.length) { box.innerHTML = `<div class="card-vazio">${ic("circle-check")}Nada vencendo nos próximos 14 dias.</div>`; return; }
  box.innerHTML = grupos.map(([titulo, lista, cls]) => `
    <div class="venc-grupo ${cls}">${titulo} · ${fmt(soma(lista.filter((i) => i.tipo !== "receita")))}</div>
    ${lista.map((i) => {
      const icone = i.tipo === "fatura" ? `<span class="ic-cat azul">${ic("credit-card")}</span>` : icLanc(i.l);
      const botao = i.tipo === "fatura"
        ? `<button class="badge azul" data-pagar-fatura="${i.cartaoId}|${i.fatura}">${ic("credit-card")}Pagar</button>`
        : `<button class="badge ${i.tipo === "receita" ? "verde" : "cinza"}" data-alternar="${i.id}">${ic("check")}${i.tipo === "receita" ? "Recebi" : i.tipo === "transferencia" ? "Feita" : "Paguei"}</button>`;
      return `<div class="venc-item">${icone}
        <div class="info"><span>${esc(i.desc)}</span><span class="data ${i.data < hoje ? "atrasado" : ""}">${diaMes(i.data)} · ${esc(i.extra)}</span></div>
        <div class="dir"><span class="num ${i.tipo === "receita" ? "positivo" : ""}">${i.tipo === "receita" ? "+ " : ""}${fmt(i.valor)}</span>${botao}</div>
      </div>`;
    }).join("")}`).join("");
}

// ---------- Orçamento ----------
function renderOrcamentos(des) {
  const orc = estado.cfg.orcamentos || {};
  const cats = Object.keys(orc).filter((c) => Number(orc[c]) > 0);
  const box = $("#lista-orcamentos");
  if (!cats.length) {
    box.innerHTML = `<div class="card-vazio">${ic("gauge")}Nenhum limite definido ainda.<button class="btn-link" data-ir="ajustes">Definir limites por categoria</button></div>`;
    return;
  }
  box.innerHTML = cats.map((cat) => {
    const limite = Number(orc[cat]);
    const gasto = soma(des.filter((l) => l.categoria === cat));
    const pct = limite ? (gasto / limite) * 100 : 0;
    const cls = pct > 100 ? "estourou" : pct >= 80 ? "alerta" : "verde";
    const resto = limite - gasto;
    return `<div class="orc">
      <div class="orc-topo"><span>${esc(cat)}</span><span>${fmt(gasto)} de ${fmt(limite)}</span></div>
      <div class="barra ${cls}"><div style="width:${Math.min(pct, 100)}%"></div></div>
      <span class="sub ${resto < 0 ? "atrasado" : ""}">${resto >= 0 ? `Ainda pode gastar ${fmt(resto)}` : `Passou ${fmt(-resto)} do limite`}</span>
    </div>`;
  }).join("");
}

// ---------- Gráficos ----------
function renderCategorias(des, total) {
  const porCat = {};
  des.forEach((l) => (porCat[l.categoria || "Sem categoria"] = (porCat[l.categoria || "Sem categoria"] || 0) + Number(l.valor)));
  const itens = Object.entries(porCat).sort((a, b) => b[1] - a[1]);
  const ul = $("#lista-categorias");
  const canvas = $("#graf-categorias");
  if (estado.graficos.cat) { estado.graficos.cat.destroy(); estado.graficos.cat = null; }
  if (!itens.length) {
    ul.innerHTML = `<li class="vazio" style="display:block">Nenhuma despesa neste mês.</li>`;
    canvas.parentElement.hidden = true;
    return;
  }
  canvas.parentElement.hidden = false;
  ul.innerHTML = itens.map(([cat, v], i) => `
    <li><span class="bolinha" style="background:${CORES[i % CORES.length]}"></span>
    <span>${esc(cat)}</span><span class="num font-semibold">${fmt(v)}</span>
    <span class="pct">${total ? Math.round((v / total) * 100) : 0}%</span></li>`).join("");
  if (!window.Chart) return;
  estado.graficos.cat = new Chart(canvas, {
    type: "doughnut",
    data: {
      labels: itens.map((i) => i[0]),
      datasets: [{ data: itens.map((i) => arred(i[1])), backgroundColor: itens.map((_, i) => CORES[i % CORES.length]), borderWidth: 3, borderColor: "#fff", hoverOffset: 6 }]
    },
    options: {
      maintainAspectRatio: false, cutout: "68%",
      plugins: { legend: { display: false }, tooltip: { ...TOOLTIP, callbacks: { label: (c) => ` ${c.label}: ${fmt(c.parsed)}` } } }
    }
  });
}

const TOOLTIP = { backgroundColor: "#0F172A", padding: 10, cornerRadius: 10, titleFont: { weight: "700" }, bodyFont: { weight: "500" }, boxPadding: 4 };
const EIXO_Y = { grid: { color: "#F1F5F9" }, border: { display: false }, ticks: { color: "#94A3B8", callback: (v) => "R$ " + fmtCurto(v) } };
const EIXO_X = { grid: { display: false }, border: { display: false }, ticks: { color: "#94A3B8" } };
const LEGENDA = { position: "bottom", labels: { boxWidth: 8, boxHeight: 8, usePointStyle: true, pointStyle: "circle", color: "#475569", padding: 16 } };

function graficoBarras(chave, canvas, rotulos, rec, des, comLinha = false) {
  if (estado.graficos[chave]) { estado.graficos[chave].destroy(); estado.graficos[chave] = null; }
  if (!window.Chart) return;
  const datasets = [
    { label: "Receitas", data: rec, backgroundColor: "#10B981", borderRadius: 7, maxBarThickness: 26, order: 2 },
    { label: "Despesas", data: des, backgroundColor: "#F87171", borderRadius: 7, maxBarThickness: 26, order: 2 }
  ];
  if (comLinha) datasets.push({ type: "line", label: "Resultado", data: rec.map((r, i) => arred(r - des[i])), borderColor: "#0F172A", backgroundColor: "#0F172A", pointRadius: 3, borderWidth: 2, tension: 0.35, order: 1 });
  estado.graficos[chave] = new Chart(canvas, {
    type: "bar",
    data: { labels: rotulos, datasets },
    options: {
      maintainAspectRatio: false,
      interaction: { mode: "index", intersect: false },
      plugins: { legend: LEGENDA, tooltip: { ...TOOLTIP, callbacks: { label: (c) => ` ${c.dataset.label}: ${fmt(c.parsed.y)}` } } },
      scales: { x: EIXO_X, y: EIXO_Y }
    }
  });
}

// ---------------------------------------------------------------------
//  LANÇAMENTOS (lista, calendário, seleção em lote)
// ---------------------------------------------------------------------
function preencherFiltros() {
  const selCat = $("#f-categoria"), atualCat = selCat.value;
  const cats = new Set([...estado.cfg.despesa, ...estado.cfg.receita, ...estado.todos.map((l) => l.categoria)].filter(Boolean));
  selCat.innerHTML = `<option value="">Todas as categorias</option>` + [...cats].sort((a, b) => a.localeCompare(b)).map((c) => `<option>${esc(c)}</option>`).join("");
  selCat.value = cats.has(atualCat) ? atualCat : "";

  const selConta = $("#f-conta"), atualConta = selConta.value;
  selConta.innerHTML = `<option value="">Todas as contas</option>` + contas().map((c) => `<option value="${c.id}">${esc(c.nome)}</option>`).join("");
  selConta.value = contaPorId(atualConta) ? atualConta : "";
}

function lancamentosFiltrados() {
  const busca = $("#f-busca").value.trim().toLowerCase();
  const tipo = $("#f-tipo").value, cat = $("#f-categoria").value, conta = $("#f-conta").value, st = $("#f-status").value;
  return estado.todos.filter((l) =>
    l.mes === estado.mes &&
    (!estado.dia || l.data === estado.dia) &&
    (!tipo || l.tipo === tipo) &&
    (!cat || l.categoria === cat) &&
    (!conta || l.contaId === conta || l.destinoId === conta || l.pagoCom === conta) &&
    (!st || (st === "pago" ? l.pago : !l.pago)) &&
    (!busca || `${l.descricao} ${l.subcategoria || ""}`.toLowerCase().includes(busca))
  ).sort((a, b) => b.data.localeCompare(a.data) || (a.descricao || "").localeCompare(b.descricao || ""));
}

function linhaLancamento(l, { acoes = true, lixeira = false } = {}) {
  const transf = l.tipo === "transferencia";
  const rec = l.tipo === "receita";
  const catTexto = [l.categoria, l.subcategoria].filter(Boolean).map(esc).join(" › ");
  let meta, status;
  if (transf) {
    meta = `${esc(nomeConta(l.contaId))} → ${esc(nomeConta(l.destinoId))}`;
    status = `<button class="badge ${l.pago ? "azul" : "amarelo"}" data-alternar="${l.id}">${l.pago ? "Feita" : "Agendada"}</button>`;
  } else if (l.fatura) {
    meta = `${catTexto} · ${esc(nomeConta(l.contaId))} · compra em ${diaMes(l.data)}`;
    status = `<button class="badge ${l.pago ? "verde" : "roxo"}" data-ver-fatura="${l.contaId}|${l.fatura}" title="Ver fatura">${ic("credit-card")}${l.pago ? "Fatura paga" : "Na fatura"}</button>`;
  } else {
    meta = `${catTexto} · ${esc(nomeConta(l.contaId))}`;
    status = `<button class="badge ${l.pago ? "verde" : "amarelo"}" data-alternar="${l.id}" title="Clique para mudar">${l.pago ? (rec ? "Recebido" : "Pago") : "Pendente"}</button>`;
  }
  if (l.importId) meta += ` <span class="badge cinza" title="Veio do extrato do banco">${ic("file-check")}extrato</span>`;
  const sel = estado.selecionando && !lixeira;
  const botoes = lixeira
    ? `<button class="btn btn-secundario btn-pequeno" data-restaurar="${l.id}">${ic("undo-2")}Restaurar</button>
       <button class="acao perigo" data-apagar-de-vez="${l.id}" aria-label="Apagar de vez" title="Apagar de vez">${ic("x")}</button>`
    : acoes ? `${status}
      <button class="acao" data-duplicar="${l.id}" aria-label="Duplicar" title="Duplicar">${ic("copy")}</button>
      <button class="acao" data-editar="${l.id}" aria-label="Editar" title="Editar">${ic("pencil")}</button>
      <button class="acao perigo" data-excluir="${l.id}" aria-label="Excluir" title="Excluir">${ic("trash-2")}</button>` : status;
  return `<div class="lanc ${sel && estado.selecionados.has(l.id) ? "selecionado" : ""}" ${sel ? `data-selecionar="${l.id}"` : ""}>
    <div class="lanc-esq">
      ${sel ? `<input type="checkbox" ${estado.selecionados.has(l.id) ? "checked" : ""} tabindex="-1" aria-label="Selecionar">` : ""}
      ${icLanc(l)}
    </div>
    <div class="lanc-desc"><strong>${esc(l.descricao)}</strong><span class="meta">${lixeira ? `excluído em ${dataBR(l.excluidoEm)} · ` : ""}${meta}</span></div>
    <div class="lanc-valor ${transf ? "neutro" : rec ? "positivo" : "negativo"}">${transf ? "" : rec ? "+ " : "− "}${fmt(l.valor)}</div>
    <div class="lanc-acoes">${sel ? "" : botoes}</div>
  </div>`;
}

RENDER.lancamentos = function renderLancamentos() {
  preencherFiltros();
  $("#calendario").hidden = estado.vista !== "calendario";
  if (estado.vista === "calendario") renderCalendario();
  $("#btn-selecionar").classList.toggle("btn-primario", estado.selecionando);
  $("#btn-selecionar").classList.toggle("btn-secundario", !estado.selecionando);

  const chip = $("#filtro-dia");
  chip.hidden = !estado.dia;
  if (estado.dia) chip.innerHTML = `${ic("calendar")} Mostrando só ${nomeDia(estado.dia)} <button class="btn-link" data-limpar-dia>Ver o mês todo</button>`;

  const lista = lancamentosFiltrados();
  const box = $("#lista-lancamentos");
  if (!lista.length) {
    box.innerHTML = `<div class="card-vazio" style="border:0">${ic("inbox")}${estado.todos.some((l) => l.mes === estado.mes) ? "Nada encontrado com esses filtros." : "Nenhum lançamento neste mês. Use o botão Novo lançamento para começar."}</div>`;
    $("#lanc-rodape").textContent = "";
    atualizarBarraSelecao();
    return;
  }
  let html = "", diaAnterior = "";
  for (const l of lista) {
    if (l.data !== diaAnterior) { html += `<div class="dia">${nomeDia(l.data)}</div>`; diaAnterior = l.data; }
    html += linhaLancamento(l);
  }
  box.innerHTML = html;
  const r = soma(lista.filter((l) => l.tipo === "receita")), d = soma(lista.filter((l) => l.tipo === "despesa"));
  $("#lanc-rodape").textContent = `${plural(lista.length, "lançamento", "lançamentos")} · Receitas ${fmt(r)} · Despesas ${fmt(d)}`;
  atualizarBarraSelecao();
};

function renderCalendario() {
  const [y, m] = partes(estado.mes);
  const primeiro = new Date(y, m - 1, 1).getDay();
  const dias = new Date(y, m, 0).getDate();
  const hoje = hojeISO();
  const doMes = estado.todos.filter((l) => l.data.startsWith(estado.mes) && !l.fatura);
  const faturas = cartoes().map((c) => ({ c, venc: vencimentoFatura(c, estado.mes), total: soma(comprasDaFatura(c.id, estado.mes)) })).filter((f) => f.total > 0);

  let html = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => `<div class="cal-cab">${d}</div>`).join("");
  for (let i = 0; i < primeiro; i++) html += `<div class="cal-dia fora"></div>`;
  for (let d = 1; d <= dias; d++) {
    const data = `${estado.mes}-${pad(d)}`;
    const itens = doMes.filter((l) => l.data === data);
    const r = soma(itens.filter((l) => l.tipo === "receita"));
    const ds = soma(itens.filter((l) => l.tipo === "despesa")) + faturas.filter((f) => f.venc === data).reduce((t, f) => t + f.total, 0);
    const pend = itens.some((l) => !l.pago) || faturas.some((f) => f.venc === data);
    html += `<button class="cal-dia ${data === hoje ? "hoje" : ""} ${data === estado.dia ? "sel" : ""}" data-dia="${data}">
      <span class="n">${d}${pend ? `<span class="p" title="Tem pendências"></span>` : ""}</span>
      ${r ? `<span class="r">+${fmtCurto(r)}</span>` : ""}${ds ? `<span class="d">−${fmtCurto(ds)}</span>` : ""}
    </button>`;
  }
  $("#calendario").innerHTML = html;
}

async function alternarPago(id) {
  const l = estado.todos.find((x) => x.id === id);
  if (!l) return;
  if (l.fatura) { toast("Compras no cartão são pagas junto com a fatura."); return; }
  try { await estado.store.atualizar(id, { pago: !l.pago }); }
  catch (e) { toast(mensagemErro(e)); }
}

// ---------- Seleção em lote ----------
function sairSelecao(render = true) {
  estado.selecionando = false;
  estado.selecionados.clear();
  $("#barra-selecao").hidden = true;
  if (render && estado.aba === "lancamentos") renderAtivo();
}

function atualizarBarraSelecao() {
  const n = estado.selecionados.size;
  $("#barra-selecao").hidden = !estado.selecionando;
  $("#sel-contagem").textContent = n ? `${plural(n, "selecionado", "selecionados")}` : "Toque nos lançamentos para selecionar";
  $$("#barra-selecao [data-lote]").forEach((b) => { if (b.dataset.lote !== "fechar") b.disabled = !n; });
}

async function acaoEmLote(acao) {
  if (acao === "fechar") { sairSelecao(); return; }
  const itens = estado.todos.filter((l) => estado.selecionados.has(l.id));
  if (!itens.length) return;
  const ids = itens.map((l) => l.id);
  try {
    if (acao === "pago" || acao === "pendente") {
      const alvo = itens.filter((l) => !l.fatura).map((l) => l.id);
      if (!alvo.length) { toast("Compras no cartão são pagas pela fatura."); return; }
      await estado.store.atualizarVarios(alvo, { pago: acao === "pago" });
      toast(`${plural(alvo.length, "lançamento atualizado", "lançamentos atualizados")}` + (alvo.length < ids.length ? " (compras no cartão ficaram de fora)" : ""));
      sairSelecao();
    } else if (acao === "excluir") {
      await moverParaLixeira(ids);
      sairSelecao();
    } else if (acao === "categoria") {
      const cats = [...new Set([...estado.cfg.despesa, ...estado.cfg.receita])];
      abrirForm({
        titulo: `Mudar categoria de ${plural(ids.length, "lançamento", "lançamentos")}`,
        ok: "Aplicar",
        campos: [{ name: "categoria", label: "Nova categoria", type: "select", value: cats[0], options: cats.map((c) => ({ value: c, label: c })) }],
        aoSalvar: async (v) => {
          const alvo = itens.filter((l) => l.tipo !== "transferencia").map((l) => l.id);
          await estado.store.atualizarVarios(alvo, { categoria: v.categoria, subcategoria: null });
          toast("Categoria alterada");
          sairSelecao();
        }
      });
    } else if (acao === "conta") {
      const caixa = contasCaixa();
      abrirForm({
        titulo: `Mudar conta de ${plural(ids.length, "lançamento", "lançamentos")}`,
        texto: "Compras no cartão e transferências não mudam por aqui.",
        ok: "Aplicar",
        campos: [{ name: "conta", label: "Nova conta", type: "select", value: caixa[0]?.id, options: caixa.map((c) => ({ value: c.id, label: c.nome })) }],
        aoSalvar: async (v) => {
          const alvo = itens.filter((l) => !l.fatura && l.tipo !== "transferencia").map((l) => l.id);
          await estado.store.atualizarVarios(alvo, { contaId: v.conta });
          toast(`${plural(alvo.length, "lançamento movido", "lançamentos movidos")}`);
          sairSelecao();
        }
      });
    } else if (acao === "data") {
      abrirForm({
        titulo: `Mudar data de ${plural(ids.length, "lançamento", "lançamentos")}`,
        texto: "Compras no cartão ficam de fora, porque a data define a fatura.",
        ok: "Aplicar",
        campos: [{ name: "data", label: "Nova data", type: "date", value: hojeISO(), required: true }],
        aoSalvar: async (v) => {
          const alvo = itens.filter((l) => !l.fatura).map((l) => l.id);
          await estado.store.atualizarVarios(alvo, { data: v.data, mes: v.data.slice(0, 7) });
          toast("Datas alteradas");
          sairSelecao();
        }
      });
    }
  } catch (e) { toast(mensagemErro(e)); }
}

// ---------------------------------------------------------------------
//  DIÁLOGO DE LANÇAMENTO (novo, editar, duplicar, transferir)
// ---------------------------------------------------------------------
const dlg = $("#dlg-lanc");
const form = $("#form-lanc");
let editando = null;
let aoSalvarLanc = null;

function opcoesConta(lista, atual) {
  return lista.map((c) => `<option value="${c.id}" ${c.id === atual ? "selected" : ""}>${esc(c.nome)}</option>`).join("");
}

function preencherSubcategorias(sub) {
  const cat = form.categoria.value;
  const subs = [...(estado.cfg.subcategorias?.[cat] || [])];
  if (sub && !subs.includes(sub)) subs.push(sub);
  $("#campo-subcategoria").hidden = form.tipo.value === "transferencia" || !subs.length;
  form.subcategoria.innerHTML = `<option value="">—</option>` + subs.map((s) => `<option>${esc(s)}</option>`).join("");
  form.subcategoria.value = sub || "";
}

function configurarTipo(tipo, { categoria, subcategoria, contaId, destinoId } = {}) {
  const transf = tipo === "transferencia";
  $("#campo-categoria").hidden = transf;
  $("#campo-destino").hidden = !transf;
  form.categoria.required = !transf;

  if (!transf) {
    const cats = [...(estado.cfg[tipo] || [])];
    if (categoria && !cats.includes(categoria)) cats.push(categoria);
    form.categoria.innerHTML = cats.map((c) => `<option>${esc(c)}</option>`).join("");
    if (categoria) form.categoria.value = categoria;
  }
  preencherSubcategorias(subcategoria);

  const caixa = contasCaixa();
  if (tipo === "despesa") {
    form.conta.innerHTML = `<optgroup label="Contas">${opcoesConta(caixa, contaId)}</optgroup>` +
      (cartoes().length ? `<optgroup label="Cartões de crédito">${opcoesConta(cartoes(), contaId)}</optgroup>` : "");
  } else {
    form.conta.innerHTML = opcoesConta(caixa, contaId);
  }
  if (contaId && [...form.conta.options].some((o) => o.value === contaId)) form.conta.value = contaId;
  form.destino.innerHTML = opcoesConta(caixa, destinoId);
  if (transf && !destinoId && caixa.length > 1) form.destino.value = caixa.find((c) => c.id !== form.conta.value)?.id;

  $("#lbl-conta").textContent = transf ? "Sai da conta" : tipo === "receita" ? "Entra na conta" : "Conta ou cartão";
  atualizarCartaoInfo();
}

function atualizarCartaoInfo() {
  const tipo = form.tipo.value;
  const conta = contaPorId(form.conta.value);
  const cartao = tipo === "despesa" && conta?.tipo === "cartao";
  $("#campo-pago").hidden = cartao;
  $("#lbl-pago").textContent = tipo === "receita" ? "Já foi recebido" : tipo === "transferencia" ? "Já foi feita" : "Já foi pago";
  $("#lbl-data").textContent = cartao ? "Data da compra" : "Data / vencimento";
  const info = $("#info-fatura");
  info.hidden = !cartao || !form.data.value;
  if (cartao && form.data.value) {
    const f = editando?.fatura && editando.grupo && editando.contaId === conta.id ? editando.fatura : calcFatura(conta, form.data.value);
    info.textContent = `Entra na fatura de ${nomeMes(f)}, que vence em ${dataBR(vencimentoFatura(conta, f))}.`;
  }
  textoRepetir();
}

function textoRepetir() {
  const modo = form.repetir.value;
  $("#campo-vezes").hidden = !modo;
  const el = $("#txt-repetir");
  if (!modo) { el.textContent = ""; return; }
  const n = Math.max(2, Math.min(120, parseInt(form.vezes.value) || 2));
  const v = parseFloat(form.valor.value) || 0;
  const passo = { mensal: "mês", parcelado: "mês", semanal: "semana", anual: "ano" }[modo];
  el.textContent = modo === "parcelado" ? `${n} parcelas de cerca de ${fmt(v / n)} (total ${fmt(v)}), uma por mês.` : `${n} lançamentos de ${fmt(v)}, um por ${passo}.`;
}

function sugestoesDescricao() {
  const vistos = new Map();
  [...estado.todos].sort((a, b) => b.data.localeCompare(a.data)).forEach((l) => {
    const d = semParcela(l.descricao);
    if (d && !vistos.has(d.toLowerCase())) vistos.set(d.toLowerCase(), d);
  });
  $("#sugestoes").innerHTML = [...vistos.values()].slice(0, 300).map((d) => `<option value="${esc(d)}">`).join("");
}

// base: valores para preencher (duplicar, comprar desejo...)
function abrirNovo(tipo = "despesa", base = null, depois = null) {
  editando = null;
  aoSalvarLanc = depois;
  form.reset();
  const t = base?.tipo || tipo;
  $("#dlg-titulo").textContent = base?.titulo || (t === "transferencia" ? "Transferência entre contas" : "Novo lançamento");
  form.querySelector(`input[name="tipo"][value="${t}"]`).checked = true;
  form.data.value = base?.data || (estado.mes === mesDeHoje() ? hojeISO() : `${estado.mes}-01`);
  if (base) {
    form.descricao.value = semParcela(base.descricao || "");
    if (base.valor) form.valor.value = base.valor;
  }
  configurarTipo(t, { categoria: base?.categoria, subcategoria: base?.subcategoria, contaId: base?.contaId || contasCaixa()[0]?.id, destinoId: base?.destinoId });
  if (base && t !== "transferencia") form.pago.checked = base.pago ?? true;
  $("#bloco-repetir").hidden = false;
  textoRepetir();
  sugestoesDescricao();
  dlg.showModal();
  icones();
  setTimeout(() => (base ? form.valor : form.descricao).focus(), 50);
}

function abrirEditar(id) {
  const l = estado.todos.find((x) => x.id === id);
  if (!l) return;
  editando = l;
  aoSalvarLanc = null;
  form.reset();
  $("#dlg-titulo").textContent = "Editar lançamento";
  form.querySelector(`input[name="tipo"][value="${l.tipo}"]`).checked = true;
  form.descricao.value = l.descricao;
  form.valor.value = l.valor;
  form.data.value = l.data;
  form.pago.checked = !!l.pago;
  configurarTipo(l.tipo, { categoria: l.categoria, subcategoria: l.subcategoria, contaId: l.contaId, destinoId: l.destinoId });
  $("#bloco-repetir").hidden = true;
  sugestoesDescricao();
  dlg.showModal();
  icones();
}

function abrirDuplicar(id) {
  const l = estado.todos.find((x) => x.id === id);
  if (!l) return;
  const data = estado.mes === mesDeHoje() ? hojeISO() : l.data;
  abrirNovo(l.tipo, { ...l, data, pago: l.fatura ? false : l.pago, titulo: "Duplicar lançamento" });
}

form.addEventListener("change", (e) => {
  const n = e.target.name;
  if (n === "tipo") configurarTipo(e.target.value, { contaId: form.conta.value });
  else if (n === "categoria") preencherSubcategorias();
  else if (n === "conta" || n === "data") atualizarCartaoInfo();
  else if (n === "repetir") {
    form.vezes.value = { mensal: 12, parcelado: 3, semanal: 4, anual: 2 }[e.target.value] || 2;
    textoRepetir();
  } else if (n === "descricao" && !editando) {
    const alvo = form.descricao.value.trim().toLowerCase();
    const igual = [...estado.todos].sort((a, b) => b.data.localeCompare(a.data)).find((l) => semParcela(l.descricao).toLowerCase() === alvo);
    if (igual) {
      form.querySelector(`input[name="tipo"][value="${igual.tipo}"]`).checked = true;
      configurarTipo(igual.tipo, { categoria: igual.categoria, subcategoria: igual.subcategoria, contaId: igual.contaId, destinoId: igual.destinoId });
      if (!form.valor.value) form.valor.value = igual.valor;
      textoRepetir();
    }
  }
});
form.addEventListener("input", (e) => { if (["vezes", "valor"].includes(e.target.name)) textoRepetir(); });
$("#dlg-cancelar").addEventListener("click", () => dlg.close());

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const tipo = form.tipo.value;
  const valor = arred(parseFloat(form.valor.value));
  if (!(valor > 0)) { form.valor.focus(); return; }
  const conta = contaPorId(form.conta.value);
  if (!conta) { toast("Cadastre uma conta primeiro, em Contas e cartões."); return; }
  if (tipo === "transferencia" && form.destino.value === form.conta.value) { toast("Escolha contas diferentes para a transferência."); return; }

  const cartao = tipo === "despesa" && conta.tipo === "cartao";
  const base = {
    tipo,
    descricao: form.descricao.value.trim(),
    valor,
    data: form.data.value,
    contaId: conta.id,
    categoria: tipo === "transferencia" ? null : form.categoria.value,
    subcategoria: tipo === "transferencia" ? null : form.subcategoria.value || null,
    destinoId: tipo === "transferencia" ? form.destino.value : null,
    pago: cartao ? false : form.pago.checked,
    fatura: null,
    mes: form.data.value.slice(0, 7)
  };

  const botao = $("#dlg-salvar");
  botao.disabled = true;
  try {
    if (editando) {
      if (cartao) {
        const mesmaSerie = editando.grupo && editando.fatura && editando.contaId === conta.id;
        base.fatura = mesmaSerie ? editando.fatura : calcFatura(conta, base.data);
        base.mes = base.fatura;
        base.pago = editando.contaId === conta.id && editando.fatura === base.fatura ? !!editando.pago : false;
      } else {
        base.pagoCom = null;
      }
      await estado.store.atualizar(editando.id, base);
      toast("Lançamento atualizado");
    } else {
      const modo = form.repetir.value;
      const n = modo ? Math.max(2, Math.min(120, parseInt(form.vezes.value) || 2)) : 1;
      const grupo = n > 1 ? novoId() : null;
      const parcela = Math.floor((valor / n) * 100) / 100;
      const fatura0 = cartao ? calcFatura(conta, base.data) : null;
      const itens = [];
      for (let i = 0; i < n; i++) {
        const item = { ...base };
        if (modo === "semanal") item.data = dataMaisDias(base.data, 7 * i);
        else if (modo === "anual") item.data = dataMaisMeses(base.data, 12 * i);
        else if (modo === "mensal" || (modo === "parcelado" && !cartao)) item.data = dataMaisMeses(base.data, i);
        if (cartao) {
          item.fatura = modo === "parcelado" ? somarMes(fatura0, i) : calcFatura(conta, item.data);
          item.mes = item.fatura;
        } else {
          item.mes = item.data.slice(0, 7);
          item.pago = i === 0 ? base.pago : false;
        }
        if (n > 1) {
          item.grupo = grupo;
          item.parcela = `${i + 1}/${n}`;
          if (modo === "parcelado") {
            item.valor = i < n - 1 ? parcela : arred(valor - parcela * (n - 1));
            item.descricao = `${base.descricao} (${i + 1}/${n})`;
          }
        }
        itens.push(item);
      }
      await estado.store.adicionarVarios(itens);
      toast(n > 1 ? `${n} lançamentos criados` : "Lançamento salvo");
      if (aoSalvarLanc) await aoSalvarLanc(itens[0]);
      if (itens[0].mes !== estado.mes) mudarMes(itens[0].mes);
    }
    dlg.close();
  } catch (err) {
    console.error(err);
    toast(mensagemErro(err));
  } finally {
    botao.disabled = false;
  }
});

// ---------------------------------------------------------------------
//  EXCLUIR (vai para a lixeira, com desfazer)
// ---------------------------------------------------------------------
const dlgEx = $("#dlg-excluir");
let excluindo = null;

async function moverParaLixeira(ids) {
  await estado.store.atualizarVarios(ids, { excluidoEm: hojeISO() });
  toast(ids.length > 1 ? `${ids.length} lançamentos foram para a lixeira` : "Lançamento foi para a lixeira", {
    txt: "Desfazer",
    fn: async () => { await estado.store.atualizarVarios(ids, { excluidoEm: null }); toast("Restaurado"); }
  });
}

function abrirExcluir(id) {
  excluindo = estado.todos.find((x) => x.id === id);
  if (!excluindo) return;
  $("#excluir-texto").textContent = `${excluindo.descricao} — ${fmt(excluindo.valor)} em ${dataBR(excluindo.data)}`;
  dlgEx.querySelector('[data-acao="proximos"]').hidden = !excluindo.grupo;
  dlgEx.showModal();
  icones();
}

dlgEx.addEventListener("click", async (e) => {
  const acao = e.target.closest("[data-acao]")?.dataset.acao;
  if (!acao) return;
  if (acao === "cancelar") { dlgEx.close(); return; }
  let ids = [excluindo.id];
  if (acao === "proximos") {
    ids = estado.todos.filter((l) => l.grupo === excluindo.grupo && (l.mes > excluindo.mes || (l.mes === excluindo.mes && l.data >= excluindo.data))).map((l) => l.id);
  }
  try {
    await moverParaLixeira(ids);
    dlgEx.close();
  } catch (err) { toast(mensagemErro(err)); }
});

async function limparLixeiraAntiga() {
  const limite = dataMaisDias(hojeISO(), -30);
  const velhos = estado.lixeira.filter((l) => l.excluidoEm < limite).map((l) => l.id);
  if (velhos.length) { try { await estado.store.removerVarios(velhos); } catch {} }
}

// ---------------------------------------------------------------------
//  DIÁLOGO GENÉRICO
// ---------------------------------------------------------------------
const dlgGen = $("#dlg-form");
const formGen = $("#form-generico");
let genAtual = null;

function abrirForm({ titulo, texto = "", campos, ok = "Salvar", aoExcluir = null, aoSalvar, perigo = false, aoMudar = null }) {
  genAtual = { aoSalvar, aoExcluir, campos, aoMudar };
  $("#gen-titulo").textContent = titulo;
  const t = $("#gen-texto");
  t.innerHTML = texto; t.hidden = !texto;
  const okBtn = $("#gen-ok");
  okBtn.innerHTML = `<span>${ok}</span>`;
  okBtn.className = `btn ${perigo ? "btn-perigo" : "btn-primario"}`;
  $("#gen-excluir").hidden = !aoExcluir;
  $("#gen-campos").innerHTML = campos.map((c) => {
    const attrs = `name="${c.name}" ${c.required ? "required" : ""} ${c.min != null ? `min="${c.min}"` : ""} ${c.max != null ? `max="${c.max}"` : ""} ${c.step ? `step="${c.step}"` : ""} ${c.placeholder ? `placeholder="${esc(c.placeholder)}"` : ""} ${c.accept ? `accept="${c.accept}"` : ""} ${c.maxlength ? `maxlength="${c.maxlength}"` : ""} ${c.inputmode ? `inputmode="${c.inputmode}"` : ""} ${c.pattern ? `pattern="${c.pattern}"` : ""}`;
    let input;
    if (c.type === "select") input = `<select ${attrs}>${c.options.map((o) => `<option value="${esc(o.value)}" ${String(o.value) === String(c.value) ? "selected" : ""}>${esc(o.label)}</option>`).join("")}</select>`;
    else if (c.type === "textarea") input = `<textarea ${attrs} rows="2">${esc(c.value ?? "")}</textarea>`;
    else input = `<input type="${c.type || "text"}" ${c.type === "number" && !c.inputmode ? 'inputmode="decimal"' : ""} ${attrs} value="${c.type === "file" ? "" : esc(c.value ?? "")}">`;
    return `<label class="campo" data-campo="${c.name}" ${c.hidden ? "hidden" : ""}>${esc(c.label)}${input}${c.ajuda ? `<span class="ajuda">${c.ajuda}</span>` : ""}</label>`;
  }).join("");
  if (aoMudar) aoMudar(formGen);
  dlgGen.showModal();
  icones();
  setTimeout(() => formGen.querySelector("input:not([type=file]):not([type=hidden]), select, textarea")?.focus(), 50);
}
formGen.addEventListener("change", () => genAtual?.aoMudar?.(formGen));

function valoresForm() {
  const v = {};
  genAtual.campos.forEach((c) => {
    const el = formGen.elements[c.name];
    v[c.name] = c.type === "file" ? el.files[0] : c.type === "number" ? (el.value === "" ? null : Number(el.value)) : el.value.trim();
  });
  return v;
}

formGen.addEventListener("submit", async (e) => {
  e.preventDefault();
  const botao = $("#gen-ok");
  botao.disabled = true;
  try {
    const fechar = await genAtual.aoSalvar(valoresForm());
    if (fechar !== false) dlgGen.close();
  } catch (err) { console.error(err); toast(mensagemErro(err)); }
  finally { botao.disabled = false; }
});
$("#gen-cancelar").addEventListener("click", () => dlgGen.close());
$("#gen-excluir").addEventListener("click", async () => {
  try { if (await genAtual.aoExcluir() !== false) dlgGen.close(); } catch (err) { toast(mensagemErro(err)); }
});

// ---------------------------------------------------------------------
//  CONTAS E CARTÕES
// ---------------------------------------------------------------------
RENDER.contas = function renderContas() {
  const fim = fimDoMes(estado.mes);
  const doMesPago = estado.todos.filter((l) => l.mes === estado.mes && l.pago);
  $("#lista-contas").innerHTML = contasCaixa().map((c) => {
    const saldo = saldoConta(c.id);
    const entradas = soma(doMesPago.filter((l) => (l.tipo === "receita" && l.contaId === c.id) || (l.tipo === "transferencia" && l.destinoId === c.id)));
    const saidas = soma(doMesPago.filter((l) => (l.tipo === "despesa" && !l.fatura && l.contaId === c.id) || (l.fatura && l.pagoCom === c.id) || (l.tipo === "transferencia" && l.contaId === c.id)));
    const previsto = saldo + pendenteAte(c.id, fim);
    return `<div class="card-conta">
      <div class="topo-card"><span class="ic-cat cinza">${ic(ICONE_CONTA[c.tipo] || "landmark")}</span>
        <div class="ident"><span class="nome">${esc(c.nome)}</span><span class="tipo">${TIPOS_CONTA[c.tipo] || ""}</span></div></div>
      <span class="grande ${saldo < 0 ? "negativo" : ""}">${fmt(saldo)}</span>
      <div class="linha"><span>Entrou em ${nomeMes(estado.mes, true)}</span><b class="positivo">${fmt(entradas)}</b></div>
      <div class="linha"><span>Saiu em ${nomeMes(estado.mes, true)}</span><b class="negativo">${fmt(saidas)}</b></div>
      <div class="linha"><span>Previsto no fim do mês</span><b>${fmt(previsto)}</b></div>
      <div class="botoes">
        <button class="btn btn-secundario btn-pequeno" data-extrato="${c.id}">${ic("list")}Extrato</button>
        <button class="btn btn-secundario btn-pequeno" data-editar-conta="${c.id}">${ic("pencil")}Editar</button>
      </div>
    </div>`;
  }).join("") || `<div class="card-vazio">${ic("landmark")}Nenhuma conta. Cadastre sua conta do banco ou carteira.</div>`;

  $("#lista-cartoes").innerHTML = cartoes().map((c) => {
    const itens = comprasDaFatura(c.id, estado.mes);
    const total = soma(itens);
    const st = statusFatura(c, estado.mes, itens);
    const emAberto = soma(estado.todos.filter((l) => l.contaId === c.id && l.fatura && !l.pago));
    const limite = Number(c.limite) || 0;
    const pendente = itens.some((l) => !l.pago);
    return `<div class="card-conta card-cartao">
      <div class="topo-card"><span class="ic-cat">${ic("credit-card")}</span>
        <div class="ident"><span class="nome">${esc(c.nome)}</span><span class="tipo">Fatura de ${nomeMes(estado.mes)}</span></div>
        <span class="badge ${st.cod}">${st.txt}</span></div>
      <span class="grande">${fmt(total)}</span>
      <div class="linha"><span>Fecha em</span><b>${dataBR(fechamentoFatura(c, estado.mes))}</b></div>
      <div class="linha"><span>Vence em</span><b>${dataBR(vencimentoFatura(c, estado.mes))}</b></div>
      ${limite ? `<div class="linha"><span>Limite livre</span><b class="${limite - emAberto < 0 ? "text-red-300" : ""}">${fmt(limite - emAberto)} de ${fmt(limite)}</b></div>
      <div class="barra ${emAberto > limite ? "estourou" : emAberto / limite > 0.8 ? "alerta" : ""}"><div style="width:${Math.min(100, (emAberto / limite) * 100)}%"></div></div>` : ""}
      <div class="botoes">
        <button class="btn btn-claro btn-pequeno" data-ver-fatura="${c.id}|${estado.mes}">${ic("receipt")}Ver compras</button>
        ${pendente ? `<button class="btn btn-verde btn-pequeno" data-pagar-fatura="${c.id}|${estado.mes}">${ic("check")}Pagar fatura</button>` : ""}
        <button class="btn-icone btn-icone-claro" data-editar-conta="${c.id}" aria-label="Editar cartão" style="width:34px;height:34px">${ic("pencil")}</button>
      </div>
    </div>`;
  }).join("") || `<div class="card-vazio">${ic("credit-card")}Nenhum cartão cadastrado.</div>`;

  const det = $("#fatura-detalhe");
  const fa = estado.faturaAberta;
  const c = fa && contaPorId(fa.cartaoId);
  det.hidden = !c;
  if (c) {
    const itens = comprasDaFatura(c.id, fa.fatura).sort((a, b) => b.data.localeCompare(a.data));
    det.innerHTML = `<div class="card-topo"><h2>${ic("receipt")} Fatura de ${nomeMes(fa.fatura)} · ${esc(c.nome)}</h2>
      <button class="btn btn-secundario btn-pequeno" data-fechar-fatura>${ic("x")}Fechar</button></div>
      <div class="tabela-lanc sem-sombra">${itens.map((l) => linhaLancamento(l)).join("") || `<p class="vazio">Nenhuma compra nesta fatura.</p>`}</div>
      <p class="rodape-lista mt-3">Total ${fmt(soma(itens))}</p>`;
  }
};

function abrirConta(id, tipoNovo) {
  const c = id ? contaPorId(id) : null;
  const cartao = c ? c.tipo === "cartao" : tipoNovo === "cartao";
  const temLanc = c && [...estado.todos, ...estado.lixeira].some((l) => l.contaId === c.id || l.destinoId === c.id || l.pagoCom === c.id);
  const campos = cartao ? [
    { name: "nome", label: "Nome do cartão", value: c?.nome, required: true, placeholder: "Ex.: Nubank, Inter" },
    { name: "limite", label: "Limite (R$)", type: "number", step: "0.01", min: 0, value: c?.limite },
    { name: "fechamento", label: "Dia do fechamento da fatura", type: "number", min: 1, max: 31, value: c?.fechamento ?? 1, required: true, inputmode: "numeric",
      ajuda: "Compras feitas a partir deste dia vão para a fatura seguinte." },
    { name: "vencimento", label: "Dia do vencimento", type: "number", min: 1, max: 31, value: c?.vencimento ?? 10, required: true, inputmode: "numeric" }
  ] : [
    { name: "nome", label: "Nome da conta", value: c?.nome, required: true, placeholder: "Ex.: Itaú, Caixa, Carteira" },
    { name: "tipo", label: "Tipo", type: "select", value: c?.tipo || "banco", options: Object.entries(TIPOS_CONTA).map(([value, label]) => ({ value, label })) },
    { name: "saldoInicial", label: "Saldo inicial (R$)", type: "number", step: "0.01", value: c?.saldoInicial ?? 0,
      ajuda: "Quanto tinha na conta quando começou a usar o site. Depois o saldo é calculado sozinho." }
  ];
  abrirForm({
    titulo: c ? `Editar ${cartao ? "cartão" : "conta"}` : cartao ? "Novo cartão de crédito" : "Nova conta",
    campos,
    aoExcluir: c ? async () => {
      if (temLanc) { toast("Essa conta tem lançamentos. Exclua ou mude a conta deles antes."); return false; }
      if (!confirm(`Excluir ${c.nome}?`)) return false;
      estado.cfg.contas = contas().filter((x) => x.id !== c.id);
      await salvarCfg("Excluída");
    } : null,
    aoSalvar: async (v) => {
      const dados = cartao
        ? { nome: v.nome, tipo: "cartao", limite: v.limite || 0, fechamento: v.fechamento, vencimento: v.vencimento }
        : { nome: v.nome, tipo: v.tipo, saldoInicial: v.saldoInicial || 0 };
      if (c) Object.assign(c, dados);
      else estado.cfg.contas.push({ id: novoId(), ...dados });
      await salvarCfg(c ? "Atualizado" : "Cadastrado");
    }
  });
}

function abrirPagarFatura(cartaoId, fatura) {
  const c = contaPorId(cartaoId);
  const itens = comprasDaFatura(cartaoId, fatura).filter((l) => !l.pago);
  if (!c || !itens.length) { toast("Essa fatura não tem nada em aberto."); return; }
  const caixa = contasCaixa();
  if (!caixa.length) { toast("Cadastre uma conta para pagar a fatura."); return; }
  abrirForm({
    titulo: `Pagar fatura ${c.nome}`,
    texto: `<p>Fatura de <b>${nomeMes(fatura)}</b> · ${plural(itens.length, "compra", "compras")} · <b>${fmt(soma(itens))}</b>. O valor sai do saldo da conta escolhida.</p>`,
    ok: "Confirmar pagamento",
    campos: [
      { name: "conta", label: "Pagar com", type: "select", value: caixa[0].id, options: caixa.map((x) => ({ value: x.id, label: `${x.nome} (${fmt(saldoConta(x.id))})` })) },
      { name: "data", label: "Data do pagamento", type: "date", value: hojeISO(), required: true }
    ],
    aoSalvar: async (v) => {
      await estado.store.atualizarVarios(itens.map((l) => l.id), { pago: true, pagoCom: v.conta, pagoEm: v.data });
      toast("Fatura paga");
    }
  });
}

// ---------------------------------------------------------------------
//  IMPORTAR EXTRATO (com conferência do que já foi lançado à mão)
// ---------------------------------------------------------------------
function abrirImportar() {
  if (!contas().length) { toast("Cadastre uma conta primeiro."); return; }
  let plano = null;
  abrirForm({
    titulo: "Importar extrato",
    texto: `<p>Baixe o extrato no app ou site do banco em <b>OFX</b> (recomendado) ou <b>CSV</b>. O que já foi importado é ignorado, e o que você já lançou à mão é só marcado como conferido, sem duplicar.</p>`,
    ok: "Ler arquivo",
    campos: [
      { name: "conta", label: "Conta ou cartão do extrato", type: "select", value: contas()[0].id, options: contas().map((c) => ({ value: c.id, label: c.nome })) },
      { name: "arquivo", label: "Arquivo", type: "file", accept: ".ofx,.csv,.txt", required: true }
    ],
    aoSalvar: async (v) => {
      if (!plano) {
        const conta = contaPorId(v.conta);
        const cartao = conta.tipo === "cartao";
        const brutos = await lerExtrato(v.arquivo);
        const existentes = new Set([...estado.todos, ...estado.lixeira].map((l) => l.importId).filter(Boolean));
        const novos = brutos.filter((b) => !existentes.has(b.importId) && (!cartao || b.valor < 0));
        const usados = new Set();
        plano = { criar: [], conferir: [] };
        for (const b of novos) {
          const tipo = b.valor < 0 ? "despesa" : "receita";
          const par = estado.todos.find((l) => !l.importId && !usados.has(l.id) && l.contaId === conta.id && l.tipo === tipo &&
            Math.abs(Number(l.valor) - Math.abs(b.valor)) < 0.01 && Math.abs(diasEntre(l.data, b.data)) <= 3);
          if (par) { usados.add(par.id); plano.conferir.push({ l: par, b }); }
          else plano.criar.push(montarImportado(b, conta));
        }
        const ignorados = brutos.length - plano.criar.length - plano.conferir.length;
        const linhas = [
          ...plano.criar.map((l) => `<div><span>${diaMes(l.data)} ${esc(l.descricao)} <span class="badge azul">novo</span></span><b class="${l.tipo === "receita" ? "positivo" : "negativo"}">${fmt(l.valor)}</b></div>`),
          ...plano.conferir.map(({ l }) => `<div><span>${diaMes(l.data)} ${esc(l.descricao)} <span class="badge verde">já lançado</span></span><b>${fmt(l.valor)}</b></div>`)
        ];
        $("#gen-texto").innerHTML = `<p>Encontrei <b>${plural(brutos.length, "movimentação", "movimentações")}</b>: <b>${plano.criar.length}</b> novas, <b>${plano.conferir.length}</b> que você já tinha lançado` +
          (ignorados ? ` e ${ignorados} ignorada(s) (já importadas${cartao ? " ou pagamentos de fatura" : ""})` : "") + `.</p>` +
          (linhas.length ? `<div class="preview-import">${linhas.slice(0, 120).join("")}</div><p class="sub">A categoria vem de lançamentos antigos com a mesma descrição; o resto vai para "Outros".</p>` : "");
        $("#gen-texto").hidden = false;
        $("#gen-ok").innerHTML = linhas.length ? `<span>Importar e conferir</span>` : "<span>Fechar</span>";
        formGen.querySelector('[data-campo="arquivo"]').hidden = true;
        formGen.elements.arquivo.required = false;
        formGen.elements.conta.disabled = true;
        return false;
      }
      if (plano.criar.length) await estado.store.adicionarVarios(plano.criar);
      for (const { l, b } of plano.conferir) await estado.store.atualizar(l.id, { importId: b.importId, pago: l.fatura ? !!l.pago : true });
      if (plano.criar.length || plano.conferir.length) toast(`${plano.criar.length} importados, ${plano.conferir.length} conferidos`);
    }
  });
}

function montarImportado(b, conta) {
  const tipo = b.valor < 0 ? "despesa" : "receita";
  const alvo = b.descricao.toLowerCase();
  const parecido = estado.todos.find((l) => l.tipo === tipo && (l.descricao || "").toLowerCase() === alvo && l.categoria);
  const categoria = parecido?.categoria || (estado.cfg[tipo].includes("Outros") ? "Outros" : estado.cfg[tipo][0]);
  const item = { tipo, descricao: b.descricao, valor: arred(Math.abs(b.valor)), data: b.data, contaId: conta.id,
                 categoria, subcategoria: parecido?.subcategoria || null, destinoId: null, importId: b.importId, pago: true, fatura: null, mes: b.data.slice(0, 7) };
  if (conta.tipo === "cartao") { item.fatura = calcFatura(conta, b.data); item.mes = item.fatura; item.pago = false; }
  return item;
}

// ---------------------------------------------------------------------
//  METAS, RESERVA DE EMERGÊNCIA E DESAFIOS
// ---------------------------------------------------------------------
function gastosEssenciaisMedios() {
  const meses = [1, 2, 3].map((i) => somarMes(mesDeHoje(), -i));
  const vals = meses.map((m) => soma(doMesSemTransf(m).filter((l) => l.tipo === "despesa" && grupoDe(l.categoria) === "necessidade"))).filter((v) => v > 0);
  return media(vals);
}

function renderReserva() {
  const box = $("#reserva-card");
  const meses = Number(estado.cfg.reservaMeses) || 6;
  const essenciais = gastosEssenciaisMedios();
  if (!essenciais) {
    box.innerHTML = `<div class="gasto-dia"><div class="grid gap-1"><span class="rotulo">${ic("shield")} Reserva de emergência</span>
      <span class="sub">Depois de um mês de lançamentos, o site calcula a sua reserva ideal.</span></div></div>`;
    return;
  }
  const ideal = Math.ceil((essenciais * meses) / 100) * 100;
  const meta = estado.cfg.metas.find((m) => m.reserva);
  const guardado = Number(meta?.guardado) || 0;
  const pct = Math.min(100, (guardado / ideal) * 100);
  const precisaAtualizar = meta && Math.abs(Number(meta.alvo) - ideal) / ideal > 0.02;
  box.innerHTML = `<div class="gasto-dia">
    <div class="grid gap-1">
      <span class="rotulo">${ic("shield")} Reserva de emergência ideal</span>
      <span class="grande">${fmt(ideal)}</span>
      <span class="sub">${meses} meses dos seus gastos essenciais (cerca de ${fmt(essenciais)} por mês)</span>
    </div>
    <div class="detalhes">
      ${meta ? `<div><span>Já guardado</span><b>${fmt(guardado)}</b></div><div><span>Falta</span><b>${fmt(Math.max(0, ideal - guardado))}</b></div>
        <div class="barra mt-1"><div style="width:${pct}%"></div></div>` : ""}
      ${!meta ? `<button class="btn btn-verde mt-1" data-reserva="criar">${ic("plus")}Criar meta de reserva</button>`
        : precisaAtualizar ? `<button class="btn btn-claro btn-pequeno mt-1" data-reserva="atualizar">${ic("refresh-cw")}Atualizar meta para ${fmt(ideal)}</button>` : ""}
    </div>
  </div>`;
  box.dataset.ideal = ideal;
}

async function acaoReserva(tipo) {
  const ideal = Number($("#reserva-card").dataset.ideal);
  if (tipo === "criar") estado.cfg.metas.unshift({ id: novoId(), nome: "Reserva de emergência", alvo: ideal, guardado: 0, prazo: "", reserva: true });
  else { const m = estado.cfg.metas.find((x) => x.reserva); if (m) m.alvo = ideal; }
  await salvarCfg(tipo === "criar" ? "Meta de reserva criada" : "Meta atualizada");
}

RENDER.metas = function renderMetas() {
  renderReserva();
  const metas = estado.cfg.metas || [];
  $("#lista-metas").innerHTML = metas.map((m) => {
    const alvo = Number(m.alvo) || 0, guardado = Number(m.guardado) || 0;
    const pct = alvo ? Math.min(100, (guardado / alvo) * 100) : 0;
    const falta = Math.max(0, alvo - guardado);
    let ritmo = "";
    if (falta > 0 && m.prazo) {
      const [ya, ma] = partes(mesDeHoje()), [yp, mp] = partes(m.prazo);
      const meses = (yp - ya) * 12 + (mp - ma) + 1;
      ritmo = meses > 0 ? `Guardando ${fmt(falta / meses)} por mês, chega lá em ${nomeMes(m.prazo, true)}.` : `O prazo (${nomeMes(m.prazo, true)}) já passou.`;
    }
    return `<div class="card-conta">
      <div class="topo-card"><span class="ic-cat ${m.reserva ? "azul" : "verde"}">${ic(m.reserva ? "shield" : "target")}</span>
        <div class="ident"><span class="nome">${esc(m.nome)}</span><span class="tipo">${m.prazo ? "até " + nomeMes(m.prazo, true) : "sem prazo"}</span></div>
        <span class="badge ${falta > 0 ? "cinza" : "verde"}">${Math.round(pct)}%</span></div>
      <span class="grande">${fmt(guardado)}</span>
      <div class="barra verde"><div style="width:${pct}%"></div></div>
      <div class="linha"><span>Meta ${fmt(alvo)}</span><b>${falta > 0 ? `faltam ${fmt(falta)}` : "Meta atingida"}</b></div>
      ${ritmo ? `<span class="sub">${ritmo}</span>` : ""}
      <div class="botoes">
        <button class="btn btn-primario btn-pequeno" data-meta-mov="${m.id}|+">${ic("plus")}Guardar</button>
        <button class="btn btn-secundario btn-pequeno" data-meta-mov="${m.id}|-">${ic("minus")}Retirar</button>
        <button class="btn btn-secundario btn-pequeno" data-editar-meta="${m.id}">${ic("pencil")}Editar</button>
      </div>
    </div>`;
  }).join("") || `<div class="card-vazio">${ic("target")}Crie uma meta, como viagem ou carro, e acompanhe quanto já juntou.</div>`;
  renderDesafios();
};

function abrirMeta(id) {
  const m = id ? estado.cfg.metas.find((x) => x.id === id) : null;
  abrirForm({
    titulo: m ? "Editar meta" : "Nova meta",
    campos: [
      { name: "nome", label: "Nome", value: m?.nome, required: true, placeholder: "Ex.: Viagem de férias" },
      { name: "alvo", label: "Quanto quer juntar (R$)", type: "number", step: "0.01", min: 1, value: m?.alvo, required: true },
      { name: "guardado", label: "Quanto já tem guardado (R$)", type: "number", step: "0.01", min: 0, value: m?.guardado ?? 0 },
      { name: "prazo", label: "Até quando (opcional)", type: "month", value: m?.prazo || "" }
    ],
    aoExcluir: m ? async () => {
      if (!confirm(`Excluir a meta ${m.nome}?`)) return false;
      estado.cfg.metas = estado.cfg.metas.filter((x) => x.id !== m.id);
      await salvarCfg("Meta excluída");
    } : null,
    aoSalvar: async (v) => {
      const dados = { nome: v.nome, alvo: v.alvo, guardado: v.guardado || 0, prazo: v.prazo };
      if (m) Object.assign(m, dados); else estado.cfg.metas.push({ id: novoId(), ...dados });
      await salvarCfg("Meta salva");
    }
  });
}

function abrirMovMeta(id, sinal) {
  const m = estado.cfg.metas.find((x) => x.id === id);
  if (!m) return;
  abrirForm({
    titulo: sinal === "+" ? `Guardar em ${m.nome}` : `Retirar de ${m.nome}`,
    ok: sinal === "+" ? "Guardar" : "Retirar",
    campos: [{ name: "valor", label: "Valor (R$)", type: "number", step: "0.01", min: 0.01, required: true }],
    aoSalvar: async (v) => {
      m.guardado = arred(Math.max(0, (Number(m.guardado) || 0) + (sinal === "+" ? v.valor : -v.valor)));
      await salvarCfg(sinal === "+" ? "Valor guardado" : "Valor retirado");
    }
  });
}

// ---------- Desafios ----------
const TIPOS_DESAFIO = {
  semanas52: "Desafio das 52 semanas",
  dias: "Dias sem um gasto (ex.: sem delivery)",
  categoria: "Gastar menos com uma categoria"
};

function renderDesafios() {
  const hoje = hojeISO();
  const lista = estado.cfg.desafios || [];
  $("#lista-desafios").innerHTML = lista.map((d) => {
    let corpo = "", progresso = 0, resumo = "";
    if (d.tipo === "semanas52") {
      const base = Number(d.base) || 1;
      const feitas = new Set(d.feitas || []);
      const guardado = [...feitas].reduce((t, n) => t + n * base, 0);
      const total = base * 1378;
      const semanaAtual = Math.min(52, Math.floor(diasEntre(d.inicio, hoje) / 7) + 1);
      progresso = (guardado / total) * 100;
      resumo = `<span class="grande">${fmt(guardado)}</span><div class="linha"><span>de ${fmt(total)} em 52 semanas</span><b>semana ${semanaAtual}: ${fmt(semanaAtual * base)}</b></div>`;
      corpo = `<div class="semanas">${Array.from({ length: 52 }, (_, i) => i + 1).map((n) =>
        `<button class="${feitas.has(n) ? "feita" : ""}" data-semana="${d.id}|${n}" title="Semana ${n}: ${fmt(n * base)}">${n}</button>`).join("")}</div>`;
    } else if (d.tipo === "dias") {
      const total = Number(d.dias) || 30;
      const marcados = d.marcados || {};
      const diaAtual = Math.min(total, diasEntre(d.inicio, hoje) + 1);
      const ok = Object.values(marcados).filter((v) => v === "ok").length;
      let seq = 0;
      for (let i = diaAtual; i >= 1; i--) { if (marcados[i] === "ok") seq++; else if (i < diaAtual || marcados[i] === "falhou") break; }
      progresso = (ok / total) * 100;
      resumo = `<span class="grande">${ok} de ${total} dias</span><div class="linha"><span>Sequência atual</span><b class="inline-flex items-center gap-1">${ic("flame")}${plural(seq, "dia", "dias")}</b></div>`;
      corpo = `<div class="dias-desafio">${Array.from({ length: total }, (_, i) => i + 1).map((n) =>
        `<button class="${marcados[n] === "ok" ? "feita" : marcados[n] === "falhou" ? "falhou" : ""}" data-dia-desafio="${d.id}|${n}" ${n > diaAtual ? "disabled style='opacity:.35'" : ""} title="Dia ${n} · ${dataBR(dataMaisDias(d.inicio, n - 1))}">${n}</button>`).join("")}</div>
        <span class="sub">Toque no dia: uma vez para "consegui", de novo para "não consegui".</span>`;
    } else if (d.tipo === "categoria") {
      const hist = [1, 2, 3].map((i) => soma(estado.todos.filter((l) => l.tipo === "despesa" && l.categoria === d.categoria && l.mes === somarMes(estado.mes, -i)))).filter((v) => v > 0);
      const m = media(hist);
      const alvo = m * (1 - (Number(d.reducao) || 0) / 100);
      const gasto = soma(estado.todos.filter((l) => l.tipo === "despesa" && l.categoria === d.categoria && l.mes === estado.mes));
      progresso = alvo ? Math.min(100, (gasto / alvo) * 100) : 0;
      resumo = m ? `<span class="grande ${gasto > alvo ? "negativo" : ""}">${fmt(gasto)}</span>
        <div class="linha"><span>Alvo em ${soNomeMes(estado.mes)}: ${fmt(alvo)}</span><b>${gasto <= alvo ? `sobra ${fmt(alvo - gasto)}` : `passou ${fmt(gasto - alvo)}`}</b></div>
        <span class="sub">Sua média era ${fmt(m)}; a meta é gastar ${d.reducao}% menos.</span>`
        : `<span class="sub">Ainda sem histórico de ${esc(d.categoria)} para comparar.</span>`;
      corpo = `<div class="barra ${gasto > alvo ? "estourou" : progresso > 80 ? "alerta" : "verde"}"><div style="width:${progresso}%"></div></div>`;
    }
    return `<div class="card-conta">
      <div class="topo-card"><span class="ic-cat amarelo">${ic(d.tipo === "semanas52" ? "calendar-check" : d.tipo === "dias" ? "flame" : "trending-down")}</span>
        <div class="ident"><span class="nome">${esc(d.nome)}</span><span class="tipo">${d.tipo === "categoria" ? TIPOS_DESAFIO[d.tipo] : `começou em ${dataBR(d.inicio)}`}</span></div>
        <button class="acao" style="opacity:1" data-excluir-desafio="${d.id}" aria-label="Excluir desafio">${ic("trash-2")}</button></div>
      ${resumo}
      ${d.tipo !== "categoria" ? `<div class="barra verde"><div style="width:${progresso}%"></div></div>` : ""}
      ${corpo}
    </div>`;
  }).join("") || `<div class="card-vazio">${ic("trophy")}Que tal um desafio? 52 semanas, 30 dias sem delivery ou gastar menos numa categoria.</div>`;
}

function abrirDesafio() {
  const cats = estado.cfg.despesa;
  abrirForm({
    titulo: "Novo desafio",
    ok: "Começar",
    campos: [
      { name: "tipo", label: "Tipo de desafio", type: "select", value: "semanas52", options: Object.entries(TIPOS_DESAFIO).map(([value, label]) => ({ value, label })) },
      { name: "nome", label: "Nome", placeholder: "Ex.: 30 dias sem delivery", maxlength: 60 },
      { name: "base", label: "Valor da semana 1 (R$)", type: "number", step: "0.01", min: 0.01, value: 5, ajuda: "Na semana 2 guarda o dobro, na 3 o triplo, e assim por diante." },
      { name: "dias", label: "Quantos dias", type: "number", min: 3, max: 100, value: 30, inputmode: "numeric", hidden: true },
      { name: "categoria", label: "Categoria", type: "select", value: cats[0], options: cats.map((c) => ({ value: c, label: c })), hidden: true },
      { name: "reducao", label: "Gastar quantos % a menos que a média", type: "number", min: 5, max: 90, value: 20, inputmode: "numeric", hidden: true }
    ],
    aoMudar: (f) => {
      const t = f.elements.tipo.value;
      const mostrar = { base: t === "semanas52", dias: t === "dias", categoria: t === "categoria", reducao: t === "categoria" };
      Object.entries(mostrar).forEach(([k, v]) => (f.querySelector(`[data-campo="${k}"]`).hidden = !v));
      f.elements.nome.placeholder = { semanas52: "Desafio das 52 semanas", dias: "Ex.: 30 dias sem delivery", categoria: "Ex.: Menos restaurante" }[t];
    },
    aoSalvar: async (v) => {
      const d = { id: novoId(), tipo: v.tipo, inicio: hojeISO() };
      if (v.tipo === "semanas52") Object.assign(d, { nome: v.nome || "Desafio das 52 semanas", base: v.base || 1, feitas: [] });
      else if (v.tipo === "dias") Object.assign(d, { nome: v.nome || `${v.dias} dias de desafio`, dias: v.dias || 30, marcados: {} });
      else Object.assign(d, { nome: v.nome || `Gastar menos com ${v.categoria}`, categoria: v.categoria, reducao: v.reducao || 20 });
      estado.cfg.desafios.push(d);
      await salvarCfg("Desafio criado. Boa sorte!");
    }
  });
}

async function marcarSemana(id, n) {
  const d = estado.cfg.desafios.find((x) => x.id === id);
  if (!d) return;
  const s = new Set(d.feitas || []);
  s.has(n) ? s.delete(n) : s.add(n);
  d.feitas = [...s].sort((a, b) => a - b);
  await salvarCfg();
}

async function marcarDiaDesafio(id, n) {
  const d = estado.cfg.desafios.find((x) => x.id === id);
  if (!d) return;
  d.marcados ??= {};
  const atual = d.marcados[n];
  if (!atual) d.marcados[n] = "ok";
  else if (atual === "ok") d.marcados[n] = "falhou";
  else delete d.marcados[n];
  await salvarCfg();
}

// ---------------------------------------------------------------------
//  LISTA DE DESEJOS
// ---------------------------------------------------------------------
const PRIORIDADES = { alta: ["Alta", "vermelho", 0], media: ["Média", "amarelo", 1], baixa: ["Baixa", "cinza", 2] };

function folgaDoMes() {
  const [rec, des] = totaisDoMes(mesDeHoje());
  return rec - des - (Number(estado.cfg.guardarMensal) || 0);
}

RENDER.desejos = function renderDesejos() {
  const lista = [...(estado.cfg.desejos || [])].sort((a, b) => PRIORIDADES[a.prioridade][2] - PRIORIDADES[b.prioridade][2] || a.preco - b.preco);
  const folga = folgaDoMes();
  const total = lista.reduce((t, d) => t + Number(d.preco || 0), 0);
  $("#desejos-resumo").textContent = lista.length
    ? `${plural(lista.length, "item", "itens")} · ${fmt(total)} no total · folga deste mês: ${fmt(Math.max(0, folga))}`
    : "";
  const hoje = hojeISO();
  $("#lista-desejos").innerHTML = lista.map((d) => {
    const [pNome, pCor] = PRIORIDADES[d.prioridade] || PRIORIDADES.media;
    const dias = d.criadoEm ? diasEntre(d.criadoEm, hoje) : 0;
    const cabe = folga >= Number(d.preco);
    const pensado = dias >= 30;
    return `<div class="card-conta">
      <div class="topo-card"><span class="ic-cat roxo">${ic("gift")}</span>
        <div class="ident"><span class="nome">${esc(d.nome)}</span><span class="tipo">na lista há ${plural(dias, "dia", "dias")}</span></div>
        <span class="badge ${pCor}">${pNome}</span></div>
      <span class="grande">${fmt(d.preco)}</span>
      <div class="flex flex-wrap gap-2">
        <span class="badge ${cabe ? "verde" : "cinza"}">${ic(cabe ? "circle-check" : "clock")}${cabe ? "Cabe na folga do mês" : "Ainda não cabe no mês"}</span>
        <span class="badge ${pensado ? "verde" : "amarelo"}" title="Regra dos 30 dias: espere antes de comprar por impulso">${ic("hourglass")}${pensado ? "Já pensou 30 dias" : `Espere mais ${30 - dias} dias`}</span>
      </div>
      ${d.obs ? `<span class="sub">${esc(d.obs)}</span>` : ""}
      <div class="botoes">
        <button class="btn btn-primario btn-pequeno" data-comprar-desejo="${d.id}">${ic("shopping-bag")}Comprei</button>
        ${d.link ? `<a class="btn btn-secundario btn-pequeno" href="${esc(d.link)}" target="_blank" rel="noopener">${ic("external-link")}Ver loja</a>` : ""}
        <button class="btn btn-secundario btn-pequeno" data-editar-desejo="${d.id}">${ic("pencil")}Editar</button>
      </div>
    </div>`;
  }).join("") || `<div class="card-vazio">${ic("gift")}Anote aqui o que você quer comprar. O site mostra quando cabe no mês e lembra da regra dos 30 dias.</div>`;
};

function abrirDesejo(id) {
  const d = id ? estado.cfg.desejos.find((x) => x.id === id) : null;
  abrirForm({
    titulo: d ? "Editar desejo" : "Novo desejo",
    campos: [
      { name: "nome", label: "O que é", value: d?.nome, required: true, placeholder: "Ex.: Fone de ouvido", maxlength: 80 },
      { name: "preco", label: "Preço (R$)", type: "number", step: "0.01", min: 0.01, value: d?.preco, required: true },
      { name: "prioridade", label: "Prioridade", type: "select", value: d?.prioridade || "media", options: Object.entries(PRIORIDADES).map(([value, [label]]) => ({ value, label })) },
      { name: "link", label: "Link da loja (opcional)", type: "url", value: d?.link, placeholder: "https://" },
      { name: "obs", label: "Observação (opcional)", type: "textarea", value: d?.obs, maxlength: 200 }
    ],
    aoExcluir: d ? async () => {
      estado.cfg.desejos = estado.cfg.desejos.filter((x) => x.id !== d.id);
      await salvarCfg("Removido da lista");
    } : null,
    aoSalvar: async (v) => {
      const dados = { nome: v.nome, preco: v.preco, prioridade: v.prioridade, link: v.link, obs: v.obs };
      if (d) Object.assign(d, dados); else estado.cfg.desejos.push({ id: novoId(), criadoEm: hojeISO(), ...dados });
      await salvarCfg(d ? "Desejo atualizado" : "Adicionado à lista");
    }
  });
}

function comprarDesejo(id) {
  const d = estado.cfg.desejos.find((x) => x.id === id);
  if (!d) return;
  const cat = estado.cfg.despesa.includes("Compras") ? "Compras" : estado.cfg.despesa[0];
  abrirNovo("despesa", { tipo: "despesa", descricao: d.nome, valor: d.preco, categoria: cat, data: hojeISO(), titulo: "Registrar a compra" }, async () => {
    estado.cfg.desejos = estado.cfg.desejos.filter((x) => x.id !== id);
    await salvarCfg();
  });
}

// ---------------------------------------------------------------------
//  QUEM ME DEVE / QUEM EU DEVO
// ---------------------------------------------------------------------
RENDER.emprestimos = function renderEmprestimos() {
  const lista = estado.cfg.emprestimos || [];
  const abertos = lista.filter((e) => !e.quitado);
  const restante = (e) => Math.max(0, Number(e.valor) - (Number(e.pago) || 0));
  const meDevem = abertos.filter((e) => e.direcao === "me-deve").reduce((t, e) => t + restante(e), 0);
  const euDevo = abertos.filter((e) => e.direcao === "eu-devo").reduce((t, e) => t + restante(e), 0);
  $("#emp-cards").innerHTML = lista.length ? `
    <div class="mini-card"><span class="rotulo">Te devem</span><strong class="positivo">${fmt(meDevem)}</strong></div>
    <div class="mini-card"><span class="rotulo">Você deve</span><strong class="negativo">${fmt(euDevo)}</strong></div>
    <div class="mini-card"><span class="rotulo">Saldo</span><strong>${fmt(meDevem - euDevo)}</strong></div>` : "";
  const hoje = hojeISO();
  const card = (e) => {
    const meDeve = e.direcao === "me-deve";
    const dias = diasEntre(e.data, hoje);
    const cobrar = meDeve && !e.quitado && e.lembrete && e.lembrete <= hoje;
    return `<div class="card-conta" style="${e.quitado ? "opacity:.6" : ""}">
      <div class="topo-card"><span class="ic-cat ${meDeve ? "verde" : "vermelho"}">${ic(meDeve ? "hand-coins" : "handshake")}</span>
        <div class="ident"><span class="nome">${esc(e.pessoa)}</span><span class="tipo">${dataBR(e.data)} · há ${plural(dias, "dia", "dias")}</span></div>
        <span class="badge ${e.quitado ? "cinza" : meDeve ? "verde" : "vermelho"}">${e.quitado ? "Quitado" : meDeve ? "Me deve" : "Eu devo"}</span></div>
      <span class="grande ${e.quitado ? "" : meDeve ? "positivo" : "negativo"}">${fmt(e.quitado ? e.valor : restante(e))}</span>
      ${Number(e.pago) > 0 && !e.quitado ? `<div class="linha"><span>Total ${fmt(e.valor)}</span><b>já ${meDeve ? "recebeu" : "pagou"} ${fmt(e.pago)}</b></div>
        <div class="barra verde"><div style="width:${Math.min(100, (e.pago / e.valor) * 100)}%"></div></div>` : ""}
      ${e.obs ? `<span class="sub">${esc(e.obs)}</span>` : ""}
      ${cobrar ? `<span class="badge amarelo">${ic("bell")}Lembrete: hora de cobrar</span>` : e.lembrete && !e.quitado ? `<span class="sub">${ic("bell")} lembrete em ${dataBR(e.lembrete)}</span>` : ""}
      <div class="botoes">
        ${e.quitado ? "" : `<button class="btn btn-primario btn-pequeno" data-emp-pagar="${e.id}">${ic("check")}${meDeve ? "Recebi" : "Paguei"}</button>`}
        ${meDeve && !e.quitado ? `<a class="btn btn-verde btn-pequeno" target="_blank" rel="noopener" href="${linkCobranca(e)}">${ic("message-circle")}Cobrar no WhatsApp</a>` : ""}
        <button class="btn btn-secundario btn-pequeno" data-emp-editar="${e.id}">${ic("pencil")}Editar</button>
      </div>
    </div>`;
  };
  const ordenar = (a, b) => (a.lembrete || "9999").localeCompare(b.lembrete || "9999") || b.data.localeCompare(a.data);
  const quitados = lista.filter((e) => e.quitado);
  $("#lista-emprestimos").innerHTML = (abertos.sort(ordenar).map(card).join("") ||
    `<div class="card-vazio">${ic("hand-coins")}Ninguém te deve nada, e você não deve a ninguém.</div>`) +
    (quitados.length ? quitados.map(card).join("") : "");
};

function linkCobranca(e) {
  const restante = Math.max(0, Number(e.valor) - (Number(e.pago) || 0));
  const msg = `Oi, ${e.pessoa}! Tudo bem? Passando para lembrar daquele valor de ${brl.format(restante)}${e.obs ? ` (${e.obs})` : ""}. Quando puder, me manda por Pix. Obrigado!`;
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

function abrirEmprestimo(id) {
  const e = id ? estado.cfg.emprestimos.find((x) => x.id === id) : null;
  abrirForm({
    titulo: e ? "Editar registro" : "Novo registro",
    campos: [
      { name: "direcao", label: "Tipo", type: "select", value: e?.direcao || "me-deve", options: [{ value: "me-deve", label: "Alguém me deve" }, { value: "eu-devo", label: "Eu devo para alguém" }] },
      { name: "pessoa", label: "Pessoa", value: e?.pessoa, required: true, maxlength: 60, placeholder: "Nome" },
      { name: "valor", label: "Valor total (R$)", type: "number", step: "0.01", min: 0.01, value: e?.valor, required: true },
      { name: "data", label: "Data", type: "date", value: e?.data || hojeISO(), required: true },
      { name: "lembrete", label: "Lembrar de cobrar em (opcional)", type: "date", value: e?.lembrete || "" },
      { name: "obs", label: "Do que se trata (opcional)", value: e?.obs, maxlength: 100, placeholder: "Ex.: ingresso do show" }
    ],
    aoExcluir: e ? async () => {
      estado.cfg.emprestimos = estado.cfg.emprestimos.filter((x) => x.id !== e.id);
      await salvarCfg("Registro excluído");
    } : null,
    aoSalvar: async (v) => {
      const dados = { direcao: v.direcao, pessoa: v.pessoa, valor: v.valor, data: v.data, lembrete: v.lembrete, obs: v.obs };
      if (e) Object.assign(e, dados); else estado.cfg.emprestimos.push({ id: novoId(), pago: 0, quitado: false, ...dados });
      await salvarCfg("Salvo");
    }
  });
}

function abrirPagamentoEmprestimo(id) {
  const e = estado.cfg.emprestimos.find((x) => x.id === id);
  if (!e) return;
  const restante = arred(Number(e.valor) - (Number(e.pago) || 0));
  abrirForm({
    titulo: e.direcao === "me-deve" ? `${e.pessoa} te pagou` : `Você pagou ${e.pessoa}`,
    texto: `<p>Faltam <b>${fmt(restante)}</b>. Pode registrar só uma parte.</p>`,
    ok: "Registrar",
    campos: [{ name: "valor", label: "Valor (R$)", type: "number", step: "0.01", min: 0.01, value: restante, required: true }],
    aoSalvar: async (v) => {
      e.pago = arred((Number(e.pago) || 0) + v.valor);
      if (e.pago >= Number(e.valor) - 0.009) { e.quitado = true; e.quitadoEm = hojeISO(); }
      await salvarCfg(e.quitado ? "Quitado!" : "Pagamento registrado");
    }
  });
}

// ---------------------------------------------------------------------
//  RELATÓRIOS
// ---------------------------------------------------------------------
RENDER.relatorios = function renderRelatorio() {
  const ano = estado.anoRel;
  const anoAtual = Number(mesDeHoje().slice(0, 4));
  $("#rel-ano").textContent = ano;
  const meses = Array.from({ length: 12 }, (_, i) => `${ano}-${pad(i + 1)}`);
  const t = meses.map(totaisDoMes);
  graficoBarras("ano", $("#graf-ano"), meses.map((m) => nomeMes(m, true).split("/")[0]), t.map((x) => x[0]), t.map((x) => x[1]), true);

  let acum = 0;
  const linhas = meses.map((m, i) => {
    const [r, d] = t[i];
    const res = r - d;
    acum += res;
    return `<tr class="${m === mesDeHoje() ? "atual" : ""}"><td class="capitalize">${soNomeMes(m)}</td><td class="positivo">${fmt(r)}</td><td class="negativo">${fmt(d)}</td>
      <td class="${res < 0 ? "negativo" : ""}">${fmt(res)}</td><td class="${acum < 0 ? "negativo" : ""}">${fmt(acum)}</td></tr>`;
  }).join("");
  const tr = t.reduce((s, x) => s + x[0], 0), td = t.reduce((s, x) => s + x[1], 0);
  $("#tab-fluxo").innerHTML = `<thead><tr><th>Mês</th><th>Receitas</th><th>Despesas</th><th>Resultado</th><th>Acumulado</th></tr></thead>
    <tbody>${linhas}</tbody>
    <tfoot><tr><td>Total</td><td class="positivo">${fmt(tr)}</td><td class="negativo">${fmt(td)}</td><td>${fmt(tr - td)}</td><td></td></tr></tfoot>`;

  renderProjecao();
  renderRegraDetalhe();
  renderPatrimonio();
  renderAssinaturas();
  renderHeatmap();

  const des = estado.todos.filter((l) => l.tipo === "despesa" && l.mes.startsWith(String(ano)));
  const porCat = {};
  des.forEach((l) => {
    const c = l.categoria || "Sem categoria";
    porCat[c] ??= { total: 0, subs: {} };
    porCat[c].total += Number(l.valor);
    if (l.subcategoria) porCat[c].subs[l.subcategoria] = (porCat[c].subs[l.subcategoria] || 0) + Number(l.valor);
  });
  const itens = Object.entries(porCat).sort((a, b) => b[1].total - a[1].total);
  const mesesCorridos = ano === anoAtual ? Number(mesDeHoje().slice(5, 7)) : 12;
  const maior = itens[0]?.[1].total || 1;
  $("#rel-categorias").innerHTML = itens.length ? itens.map(([cat, { total: v, subs }], i) => {
    const subsOrd = Object.entries(subs).sort((a, b) => b[1] - a[1]);
    return `<div class="orc">
      <div class="orc-topo"><span>${esc(cat)}</span><span>${fmt(v)} · média ${fmt(v / mesesCorridos)}/mês · ${Math.round((v / td) * 100)}%</span></div>
      <div class="barra"><div style="width:${(v / maior) * 100}%;background:${CORES[i % CORES.length]}"></div></div>
      ${subsOrd.length ? `<div class="sub-cats">${subsOrd.map(([s, sv]) => `<div><span>${esc(s)}</span><span>${fmt(sv)}</span></div>`).join("")}</div>` : ""}
    </div>`;
  }).join("") : `<p class="vazio">Nenhuma despesa em ${ano}.</p>`;
};

// ---------- Projeção dos próximos 12 meses ----------
function renderProjecao() {
  const atual = mesDeHoje();
  let saldo = contasCaixa().reduce((t, c) => t + saldoConta(c.id), 0);
  const saldoHoje = saldo;
  const faturas = faturasEmAberto();
  const meses = Array.from({ length: 12 }, (_, i) => somarMes(atual, i));
  const dados = meses.map((m, i) => {
    const fim = fimDoMes(m);
    const ini = i === 0 ? "" : fimDoMes(somarMes(m, -1));
    const noPeriodo = (data) => data <= fim && (!ini || data > ini);
    const pend = estado.todos.filter((l) => !l.pago && !l.fatura && l.tipo !== "transferencia" && noPeriodo(l.data) && contaPorId(l.contaId)?.tipo !== "cartao");
    const entradas = soma(pend.filter((l) => l.tipo === "receita"));
    const saidas = soma(pend.filter((l) => l.tipo === "despesa")) + faturas.filter((f) => noPeriodo(f.venc)).reduce((t, f) => t + f.total, 0);
    saldo += entradas - saidas;
    return { m, entradas: arred(entradas), saidas: arred(saidas), saldo: arred(saldo) };
  });
  const menor = dados.reduce((a, b) => (b.saldo < a.saldo ? b : a), dados[0]);
  const negativos = dados.filter((d) => d.saldo < 0).length;
  const semReceita = dados.slice(1).filter((d) => !d.entradas).length;
  $("#proj-cards").innerHTML = `
    <div class="mini-card"><span class="rotulo">Saldo hoje</span><strong>${fmt(saldoHoje)}</strong></div>
    <div class="mini-card"><span class="rotulo">Em ${nomeMes(dados[11].m, true)}</span><strong class="${dados[11].saldo < 0 ? "negativo" : ""}">${fmt(dados[11].saldo)}</strong></div>
    <div class="mini-card"><span class="rotulo">Mês mais apertado</span><strong class="${menor.saldo < 0 ? "negativo" : ""}">${fmt(menor.saldo)}</strong><span class="sub capitalize">${nomeMes(menor.m)}</span></div>
    <div class="mini-card"><span class="rotulo">Meses no vermelho</span><strong class="${negativos ? "negativo" : "positivo"}">${negativos}</strong></div>`;
  $("#tab-projecao").innerHTML = `<thead><tr><th>Mês</th><th>Entra</th><th>Sai</th><th>Saldo no fim</th></tr></thead><tbody>${dados.map((d) =>
    `<tr class="${d.saldo < 0 ? "ruim" : ""}"><td class="capitalize">${nomeMes(d.m)}</td><td class="positivo">${fmt(d.entradas)}</td><td class="negativo">${fmt(d.saidas)}</td><td>${fmt(d.saldo)}</td></tr>`).join("")}</tbody>
    ${semReceita >= 6 ? `<caption class="sub" style="caption-side:bottom;text-align:left;padding-top:12px">Dica: lance o salário com "Repetir: todo mês" para a projeção ficar completa.</caption>` : ""}`;

  if (estado.graficos.proj) { estado.graficos.proj.destroy(); estado.graficos.proj = null; }
  if (!window.Chart) return;
  estado.graficos.proj = new Chart($("#graf-projecao"), {
    data: {
      labels: dados.map((d) => nomeMes(d.m, true)),
      datasets: [
        { type: "line", label: "Saldo previsto", data: dados.map((d) => d.saldo), borderColor: "#0F172A", backgroundColor: "rgba(15,23,42,.06)", fill: true, tension: 0.35, pointRadius: 3, borderWidth: 2, order: 1,
          segment: { borderColor: (c) => (c.p1.parsed.y < 0 ? "#EF4444" : "#0F172A") } },
        { type: "bar", label: "Entra", data: dados.map((d) => d.entradas), backgroundColor: "#A7F3D0", borderRadius: 6, maxBarThickness: 18, order: 2 },
        { type: "bar", label: "Sai", data: dados.map((d) => d.saidas), backgroundColor: "#FECACA", borderRadius: 6, maxBarThickness: 18, order: 2 }
      ]
    },
    options: {
      maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
      plugins: { legend: LEGENDA, tooltip: { ...TOOLTIP, callbacks: { label: (c) => ` ${c.dataset.label}: ${fmt(c.parsed.y)}` } } },
      scales: { x: EIXO_X, y: EIXO_Y }
    }
  });
}

// ---------- Regra 50/30/20 (detalhe) ----------
function renderRegraDetalhe() {
  const r = regraDoMes(estado.mes);
  const box = $("#regra-detalhe");
  if (!r.rec) { box.innerHTML = `<p class="vazio">Sem receitas em ${soNomeMes(estado.mes)} para comparar.</p>`; return; }
  const doMes = doMesSemTransf(estado.mes).filter((l) => l.tipo === "despesa");
  const porGrupo = { nec: {}, des: {} };
  doMes.forEach((l) => {
    const g = grupoDe(l.categoria) === "necessidade" ? "nec" : "des";
    porGrupo[g][l.categoria] = (porGrupo[g][l.categoria] || 0) + Number(l.valor);
  });
  box.innerHTML = `<div class="regra-grande">${REGRA.map((g) => {
    const pct = r[g.p], valor = r[g.k], ideal = (r.rec * g.alvo) / 100;
    const ok = g.k === "pou" ? pct >= g.alvo : pct <= g.alvo;
    const cats = g.k === "pou" ? [] : Object.entries(porGrupo[g.k]).sort((a, b) => b[1] - a[1]).slice(0, 4);
    return `<div class="regra-col">
      <span class="titulo"><span class="bolinha" style="width:10px;height:10px;border-radius:3px;background:${g.cor}"></span>${g.nome}<span class="badge ${ok ? "verde" : "vermelho"}" style="margin-left:auto">${Math.round(pct)}% · ideal ${g.alvo}%</span></span>
      <span class="valor">${fmt(valor)}</span>
      <div class="barra ${ok ? "verde" : "estourou"}"><div style="width:${Math.min(100, (pct / (g.alvo * 2)) * 100)}%"></div></div>
      <span class="sub">${ok ? "Dentro do ideal" : g.k === "pou" ? `Faltam ${fmt(ideal - valor)} para os ${g.alvo}%` : `${fmt(valor - ideal)} acima do ideal`} · ${g.dica}</span>
      ${cats.map(([c, v]) => `<div class="linha" style="display:flex;justify-content:space-between;font-size:13px"><span>${esc(c)}</span><b>${fmt(v)}</b></div>`).join("")}
    </div>`;
  }).join("")}</div>`;
}

// ---------- Assinaturas ----------
function maisRepetido(valores) {
  const cont = {};
  valores.forEach((v) => (cont[v.toFixed(2)] = (cont[v.toFixed(2)] || 0) + 1));
  return Math.max(...Object.values(cont));
}

function recorrentes() {
  const atual = mesDeHoje();
  const meses = Array.from({ length: 6 }, (_, i) => somarMes(atual, i - 5));
  const grupos = {};
  for (const l of estado.todos) {
    if (l.tipo !== "despesa" || !meses.includes(l.data.slice(0, 7)) || /\(\d+\/\d+\)$/.test(l.descricao || "")) continue;
    const k = semParcela(l.descricao).toLowerCase();
    if (k) (grupos[k] ??= []).push(l);
  }
  const lista = [];
  for (const itens of Object.values(grupos)) {
    const porMes = {};
    itens.forEach((l) => { const m = l.data.slice(0, 7); porMes[m] = (porMes[m] || 0) + Number(l.valor); });
    const ms = Object.keys(porMes).sort();
    const assinatura = itens.some((l) => /assinatura/i.test(l.categoria || ""));
    if (ms.length < 3 && !(assinatura && ms.length >= 2)) continue;
    const valores = ms.map((m) => porMes[m]);
    const ultimo = [...itens].sort((a, b) => b.data.localeCompare(a.data))[0];
    const valor = valores[valores.length - 1];
    const anterior = valores.length > 1 ? valores[valores.length - 2] : valor;
    lista.push({
      nome: semParcela(ultimo.descricao), categoria: ultimo.categoria, conta: nomeConta(ultimo.contaId), l: ultimo,
      valor, anterior, media: media(valores), meses: ms.length, ultimoMes: ms[ms.length - 1], ultimaData: ultimo.data,
      fixo: assinatura || maisRepetido(valores) >= Math.max(2, Math.ceil(valores.length * 0.6)),
      variacao: anterior ? (valor - anterior) / anterior : 0
    });
  }
  return lista.sort((a, b) => b.media - a.media);
}

function renderAssinaturas() {
  const lista = recorrentes();
  const fixos = lista.filter((r) => r.fixo), variam = lista.filter((r) => !r.fixo);
  const totFixo = fixos.reduce((t, r) => t + r.valor, 0), totVar = variam.reduce((t, r) => t + r.media, 0);
  $("#ass-cards").innerHTML = lista.length ? `
    <div class="mini-card"><span class="rotulo">Valor fixo por mês</span><strong>${fmt(totFixo)}</strong><span class="sub">${fmt(totFixo * 12)} por ano</span></div>
    <div class="mini-card"><span class="rotulo">Gastos que variam (média)</span><strong>${fmt(totVar)}</strong><span class="sub">${fmt(totVar * 12)} por ano</span></div>
    <div class="mini-card"><span class="rotulo">Juntos</span><strong>${fmt(totFixo + totVar)}</strong><span class="sub">por mês</span></div>` : "";
  const linha = (r) => {
    const v = r.fixo ? r.valor : r.media;
    const selo = r.fixo && Math.abs(r.variacao) >= 0.03
      ? `<span class="badge ${r.variacao > 0 ? "vermelho" : "verde"}">${ic(r.variacao > 0 ? "trending-up" : "trending-down")}${r.variacao > 0 ? "subiu" : "caiu"} ${Math.round(Math.abs(r.variacao) * 100)}%</span>` : "";
    return `<div class="ass">${icLanc(r.l)}
      <div class="info"><span class="nome">${esc(r.nome)}</span> ${selo}
        <div class="meta">${[r.categoria, r.conta].filter(Boolean).map(esc).join(" · ")} · em ${r.meses} dos últimos 6 meses · último em ${diaMes(r.ultimaData)}</div></div>
      <div class="dir"><b>${fmt(v)}</b><span>${r.fixo ? "por mês" : "média/mês"} · ${fmt(v * 12)}/ano</span></div>
    </div>`;
  };
  $("#lista-assinaturas").innerHTML = lista.length
    ? (fixos.length ? `<div class="ass-titulo">Valor fixo · assinaturas e mensalidades</div>${fixos.map(linha).join("")}` : "") +
      (variam.length ? `<div class="ass-titulo">Todo mês, mas o valor muda</div>${variam.map(linha).join("")}` : "")
    : `<p class="vazio">Ainda não há gastos repetidos suficientes. Eles aparecem aqui depois de 3 meses de lançamentos.</p>`;
}

// ---------- Patrimônio ----------
function patrimonioEm(corte) {
  const porConta = {}, porCartao = {};
  contasCaixa().forEach((c) => (porConta[c.id] = Number(c.saldoInicial) || 0));
  for (const l of estado.todos) {
    const v = Number(l.valor) || 0;
    if (l.tipo === "despesa" && l.fatura) {
      if (l.data > corte) continue;
      const c = contaPorId(l.contaId);
      const pagoEm = l.pagoEm || (c ? vencimentoFatura(c, l.fatura) : l.data);
      if (l.pago && pagoEm <= corte) { if (l.pagoCom in porConta) porConta[l.pagoCom] -= v; }
      else porCartao[l.contaId] = (porCartao[l.contaId] || 0) + v;
      continue;
    }
    if (!l.pago || l.data > corte) continue;
    if (l.tipo === "receita" && l.contaId in porConta) porConta[l.contaId] += v;
    else if (l.tipo === "despesa" && l.contaId in porConta) porConta[l.contaId] -= v;
    else if (l.tipo === "transferencia") {
      if (l.contaId in porConta) porConta[l.contaId] -= v;
      if (l.destinoId in porConta) porConta[l.destinoId] += v;
    }
  }
  const ativos = Object.values(porConta).reduce((a, b) => a + b, 0);
  const divida = Object.values(porCartao).reduce((a, b) => a + b, 0);
  return { porConta, porCartao, ativos, divida, liquido: ativos - divida };
}

function renderPatrimonio() {
  const atual = mesDeHoje(), hoje = hojeISO();
  const primeiro = estado.todos.reduce((m, l) => (l.data < m ? l.data : m), hoje).slice(0, 7);
  let meses = Array.from({ length: 12 }, (_, i) => somarMes(atual, i - 11)).filter((m) => m >= primeiro);
  if (!meses.length) meses = [atual];
  const pontos = meses.map((m) => patrimonioEm(m === atual ? hoje : fimDoMes(m)));
  const agora = pontos[pontos.length - 1], inicio = pontos[0];
  const varia = agora.liquido - inicio.liquido;

  $("#pat-cards").innerHTML = `
    <div class="mini-card"><span class="rotulo">Patrimônio líquido hoje</span><strong class="${agora.liquido < 0 ? "negativo" : ""}">${fmt(agora.liquido)}</strong></div>
    <div class="mini-card"><span class="rotulo">Dinheiro nas contas</span><strong>${fmt(agora.ativos)}</strong></div>
    <div class="mini-card"><span class="rotulo">Devendo no cartão</span><strong class="${agora.divida ? "negativo" : ""}">${fmt(agora.divida)}</strong></div>
    <div class="mini-card"><span class="rotulo">Variação desde ${nomeMes(meses[0], true)}</span><strong class="${varia >= 0 ? "positivo" : "negativo"}">${varia >= 0 ? "+" : "−"} ${fmt(Math.abs(varia))}</strong></div>`;

  $("#pat-composicao").innerHTML =
    contasCaixa().map((c) => `<div><span>${esc(c.nome)}</span><b>${fmt(agora.porConta[c.id])}</b></div>`).join("") +
    cartoes().filter((c) => agora.porCartao[c.id]).map((c) => `<div><span>${esc(c.nome)} (a pagar)</span><b class="negativo">− ${fmt(agora.porCartao[c.id])}</b></div>`).join("");

  if (estado.graficos.pat) { estado.graficos.pat.destroy(); estado.graficos.pat = null; }
  if (!window.Chart) return;
  estado.graficos.pat = new Chart($("#graf-patrimonio"), {
    type: "line",
    data: {
      labels: meses.map((m) => nomeMes(m, true)),
      datasets: [
        { label: "Patrimônio líquido", data: pontos.map((p) => arred(p.liquido)), borderColor: "#10B981", backgroundColor: "rgba(16,185,129,.1)", fill: true, tension: 0.35, pointRadius: 3, borderWidth: 2.5 },
        { label: "Dinheiro nas contas", data: pontos.map((p) => arred(p.ativos)), borderColor: "#94A3B8", borderDash: [5, 4], pointRadius: 0, tension: 0.35, fill: false, borderWidth: 2 }
      ]
    },
    options: {
      maintainAspectRatio: false, interaction: { mode: "index", intersect: false },
      plugins: { legend: LEGENDA, tooltip: { ...TOOLTIP, callbacks: { label: (c) => ` ${c.dataset.label}: ${fmt(c.parsed.y)}` } } },
      scales: { x: EIXO_X, y: EIXO_Y }
    }
  });
}

// ---------- Mapa de calor e dias da semana ----------
function renderHeatmap() {
  const hoje = hojeISO();
  const fimSemana = dataMaisDias(hoje, 6 - diaDaSemana(hoje));
  const inicio = dataMaisDias(fimSemana, -(16 * 7) + 1);
  const porDia = {};
  estado.todos.forEach((l) => {
    if (l.tipo !== "despesa" || l.grupo || l.data < inicio || l.data > hoje) return;
    porDia[l.data] = (porDia[l.data] || 0) + Number(l.valor);
  });
  const valores = Object.values(porDia).filter((v) => v > 0).sort((a, b) => a - b);
  const q = (p) => valores[Math.floor(p * (valores.length - 1))] || 0;
  const nivel = (v) => (!v ? 0 : v <= q(0.25) ? 1 : v <= q(0.5) ? 2 : v <= q(0.8) ? 3 : 4);
  let cels = "";
  for (let i = 0; i < 16 * 7; i++) {
    const d = dataMaisDias(inicio, i);
    const v = porDia[d] || 0;
    cels += `<div class="heat-cel ${d > hoje ? "futuro" : "n" + nivel(v)}" title="${nomeDia(d)}: ${fmt(v)}"></div>`;
  }
  $("#heatmap").innerHTML = `<div class="heatmap">
      <div class="heat-dias">${["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => `<span>${i % 2 ? d : ""}</span>`).join("")}</div>
      <div class="heat-grade">${cels}</div>
    </div>
    <div class="heat-legenda">menos ${[0, 1, 2, 3, 4].map((n) => `<span class="heat-cel n${n}"></span>`).join("")} mais</div>`;

  const somaDia = [0, 0, 0, 0, 0, 0, 0];
  Object.entries(porDia).forEach(([d, v]) => (somaDia[diaDaSemana(d)] += v));
  const mediaDia = somaDia.map((v) => v / 16);
  const max = Math.max(...mediaDia, 1);
  const iMaior = mediaDia.indexOf(Math.max(...mediaDia));
  const outros = media(mediaDia.filter((_, i) => i !== iMaior));
  $("#dias-semana").innerHTML = mediaDia.map((v, i) => `<div class="dia-sem ${i === iMaior && v > 0 ? "maior" : ""}">
      <b>${fmtCurto(v)}</b><div class="col"><div style="height:${(v / max) * 100}%"></div></div><span>${NOMES_SEMANA[i].slice(0, 3)}</span></div>`).join("") +
    (mediaDia[iMaior] > 0 ? `<p class="destaque-texto" style="grid-column:1/-1">${ic("lightbulb")} Você gasta mais às <b>${NOMES_SEMANA[iMaior].toLowerCase()}s</b>: em média ${fmt(mediaDia[iMaior])}, contra ${fmt(outros)} nos outros dias.</p>` : "");
}

// ---------------------------------------------------------------------
//  RETROSPECTIVA DO MÊS
// ---------------------------------------------------------------------
function abrirRetrospectiva(mes = estado.mes) {
  const ant = somarMes(mes, -1);
  const [rec, des] = totaisDoMes(mes);
  const [recA, desA] = totaisDoMes(ant);
  const res = rec - des;
  const despesas = doMesSemTransf(mes).filter((l) => l.tipo === "despesa");
  const maior = despesas.reduce((a, b) => (Number(b.valor) > Number(a?.valor || 0) ? b : a), null);
  const catAtual = gastoPorCategoria((l) => l.mes === mes), catAnt = gastoPorCategoria((l) => l.mes === ant);
  const difs = [...new Set([...Object.keys(catAtual), ...Object.keys(catAnt)])].map((c) => ({ c, d: (catAtual[c] || 0) - (catAnt[c] || 0) }));
  const subiu = difs.filter((x) => x.d > 0).sort((a, b) => b.d - a.d)[0];
  const caiu = difs.filter((x) => x.d < 0).sort((a, b) => a.d - b.d)[0];
  const porDia = {};
  despesas.filter((l) => l.data.startsWith(mes)).forEach((l) => (porDia[l.data] = (porDia[l.data] || 0) + Number(l.valor)));
  const diaTop = Object.entries(porDia).sort((a, b) => b[1] - a[1])[0];
  const regra = regraDoMes(mes);
  const qtd = estado.todos.filter((l) => l.mes === mes).length;

  $("#retro-titulo").innerHTML = `Seu mês de <span class="capitalize">${nomeMes(mes)}</span>`;
  $("#retro-conteudo").innerHTML = !qtd ? `<p class="vazio">Nenhum lançamento em ${soNomeMes(mes)}.</p>` : `<div class="retro-grid">
    <div class="retro-item largo">
      <span class="rotulo">${ic(res >= 0 ? "piggy-bank" : "triangle-alert")} ${res >= 0 ? "Sobrou no mês" : "Faltou no mês"}</span>
      <strong>${fmt(Math.abs(res))}</strong>
      <span class="sub" style="color:#CBD5E1">${rec ? `${Math.round((Math.abs(res) / rec) * 100)}% do que entrou` : ""}${recA || desA ? ` · no mês anterior ${recA - desA >= 0 ? "sobrou" : "faltou"} ${fmt(Math.abs(recA - desA))}` : ""}</span>
    </div>
    <div class="retro-item"><span class="rotulo">${ic("arrow-down-left")} Entrou</span><strong>${fmt(rec)}</strong>${variacaoChip(rec, recA, true)}</div>
    <div class="retro-item"><span class="rotulo">${ic("arrow-up-right")} Saiu</span><strong>${fmt(des)}</strong>${variacaoChip(des, desA, false)}</div>
    <div class="retro-item"><span class="rotulo">${ic("list")} Lançamentos</span><strong>${qtd}</strong></div>
    ${maior ? `<div class="retro-item"><span class="rotulo">${ic("crown")} Maior gasto</span><strong>${fmt(maior.valor)}</strong><span class="sub">${esc(maior.descricao)}</span></div>` : ""}
    ${subiu ? `<div class="retro-item"><span class="rotulo">${ic("trending-up")} Mais subiu</span><strong class="negativo">+ ${fmt(subiu.d)}</strong><span class="sub">${esc(subiu.c)}</span></div>` : ""}
    ${caiu ? `<div class="retro-item"><span class="rotulo">${ic("trending-down")} Mais caiu</span><strong class="positivo">− ${fmt(-caiu.d)}</strong><span class="sub">${esc(caiu.c)}</span></div>` : ""}
    ${diaTop ? `<div class="retro-item"><span class="rotulo">${ic("calendar")} Dia mais caro</span><strong>${fmt(diaTop[1])}</strong><span class="sub">${nomeDia(diaTop[0])}</span></div>` : ""}
    ${regra.rec ? `<div class="retro-item"><span class="rotulo">${ic("chart-pie")} Regra 50/30/20</span><strong>${Math.round(regra.pNec)} / ${Math.round(regra.pDes)} / ${Math.round(regra.pPou)}</strong><span class="sub">necessidades / desejos / poupança</span></div>` : ""}
  </div>`;
  $("#dlg-retro").showModal();
  icones();
}

function talvezMostrarRetrospectiva() {
  const hoje = hojeISO(), ant = somarMes(mesDeHoje(), -1);
  if (partes(hoje)[2] > 7 || pref.ler("retro-visto") === ant) return;
  if (!estado.todos.some((l) => l.mes === ant)) return;
  pref.gravar("retro-visto", ant);
  setTimeout(() => abrirRetrospectiva(ant), 600);
}

// ---------------------------------------------------------------------
//  AJUSTES
// ---------------------------------------------------------------------
RENDER.ajustes = function renderAjustes() {
  const cfg = estado.cfg;
  const subs = cfg.subcategorias || {};
  $("#lista-cat-despesa").innerHTML = cfg.despesa.map((c, i) => {
    const lista = subs[c] || [];
    const aberta = estado.catAberta === c;
    return `<div class="cat-linha">
      <button class="cat-cab" data-abrir-cat="${esc(c)}">${icLanc({ tipo: "despesa", categoria: c })}<span>${esc(c)}</span>
        <span class="qtd">${lista.length ? plural(lista.length, "subcategoria", "subcategorias") : "sem subcategorias"}</span>${ic(aberta ? "chevron-up" : "chevron-down")}</button>
      ${aberta ? `<div class="cat-corpo">
        <div class="chips">${lista.map((s, j) => `<span class="chip">${esc(s)}<button data-remover-sub="${esc(c)}" data-i="${j}" aria-label="Remover ${esc(s)}">${ic("x")}</button></span>`).join("") || `<span class="sub">Nenhuma subcategoria ainda.</span>`}</div>
        <form class="add-chip" data-add-sub="${esc(c)}"><input placeholder="Nova subcategoria de ${esc(c)}" required maxlength="40"><button class="btn btn-secundario btn-pequeno">${ic("plus")}Adicionar</button></form>
        <button class="btn btn-perigo-leve btn-pequeno justify-self-start" data-remover="despesa" data-i="${i}">${ic("trash-2")}Remover a categoria ${esc(c)}</button>
      </div>` : ""}
    </div>`;
  }).join("");

  $("#chips-receita").innerHTML = cfg.receita.map((c, i) =>
    `<span class="chip">${esc(c)}<button data-remover="receita" data-i="${i}" aria-label="Remover ${esc(c)}">${ic("x")}</button></span>`).join("");

  const orc = cfg.orcamentos || {};
  $("#form-orcamentos").innerHTML = cfg.despesa.map((c) => `
    <label><span>${esc(c)}</span>
    <input type="number" min="0" step="0.01" inputmode="decimal" name="${esc(c)}" value="${orc[c] ?? ""}" placeholder="sem limite"></label>`).join("") +
    `<button class="btn btn-primario">${ic("check")}Salvar limites</button>`;

  $("#form-grupos").innerHTML = cfg.despesa.map((c) => `
    <label><span>${esc(c)}</span>
    <select name="${esc(c)}"><option value="necessidade" ${grupoDe(c) === "necessidade" ? "selected" : ""}>Necessidade</option><option value="desejo" ${grupoDe(c) === "desejo" ? "selected" : ""}>Desejo</option></select></label>`).join("") +
    `<button class="btn btn-primario">${ic("check")}Salvar grupos</button>`;

  const fp = $("#form-planejamento");
  fp.guardar.value = cfg.guardarMensal || "";
  fp.reservaMeses.value = String(cfg.reservaMeses || 6);

  $("#info-modo").innerHTML = estado.store.modo === "firebase"
    ? `Conectado ao Firebase como <strong>${esc(estado.usuario?.email)}</strong>. ${plural(estado.todos.length, "lançamento salvo", "lançamentos salvos")}, só acessíveis pela sua conta.`
    : `Modo demonstração: os dados ficam só neste navegador. Para usar de verdade, configure o Firebase (veja o README).`;

  const lixo = [...estado.lixeira].sort((a, b) => b.excluidoEm.localeCompare(a.excluidoEm));
  $("#btn-esvaziar").hidden = !lixo.length;
  $("#lista-lixeira").innerHTML = lixo.map((l) => linhaLancamento(l, { lixeira: true })).join("") ||
    `<div class="card-vazio" style="border:0">${ic("trash-2")}A lixeira está vazia.</div>`;

  renderSeguranca();
  renderInstalar();
};

$("#aba-ajustes").addEventListener("submit", async (e) => {
  const f = e.target;
  if (f.matches(".add-chip[data-lista]")) {
    e.preventDefault();
    const input = f.querySelector("input");
    const nome = input.value.trim();
    const lista = estado.cfg[f.dataset.lista];
    if (!nome) return;
    if (lista.some((c) => c.toLowerCase() === nome.toLowerCase())) { toast("Já existe"); return; }
    lista.push(nome);
    input.value = "";
    salvarCfg("Categoria adicionada");
  } else if (f.matches("[data-add-sub]")) {
    e.preventDefault();
    const cat = f.dataset.addSub;
    const nome = f.querySelector("input").value.trim();
    estado.cfg.subcategorias ??= {};
    const lista = (estado.cfg.subcategorias[cat] ??= []);
    if (!nome) return;
    if (lista.some((c) => c.toLowerCase() === nome.toLowerCase())) { toast("Já existe"); return; }
    lista.push(nome);
    salvarCfg("Subcategoria adicionada");
  } else if (f.id === "form-orcamentos") {
    e.preventDefault();
    const orc = {};
    $$("#form-orcamentos input").forEach((i) => { const v = parseFloat(i.value); if (v > 0) orc[i.name] = arred(v); });
    estado.cfg.orcamentos = orc;
    salvarCfg("Limites salvos");
  } else if (f.id === "form-grupos") {
    e.preventDefault();
    const g = {};
    $$("#form-grupos select").forEach((s) => (g[s.name] = s.value));
    estado.cfg.grupos = g;
    salvarCfg("Grupos salvos");
  } else if (f.id === "form-planejamento") {
    e.preventDefault();
    estado.cfg.guardarMensal = arred(parseFloat(f.guardar.value) || 0);
    estado.cfg.reservaMeses = Number(f.reservaMeses.value) || 6;
    salvarCfg("Planejamento salvo");
  }
});

$("#aba-ajustes").addEventListener("click", (e) => {
  const abrir = e.target.closest("[data-abrir-cat]");
  if (abrir) { estado.catAberta = estado.catAberta === abrir.dataset.abrirCat ? null : abrir.dataset.abrirCat; renderAtivo(); return; }
  const sub = e.target.closest("[data-remover-sub]");
  if (sub) {
    const lista = estado.cfg.subcategorias[sub.dataset.removerSub];
    const [r] = lista.splice(Number(sub.dataset.i), 1);
    salvarCfg(`"${r}" removida`);
    return;
  }
  const b = e.target.closest("[data-remover]");
  if (!b) return;
  const lista = estado.cfg[b.dataset.remover];
  if (lista.length <= 1) { toast("Mantenha pelo menos uma categoria"); return; }
  const nome = lista[Number(b.dataset.i)];
  if (!confirm(`Remover a categoria "${nome}"? Os lançamentos antigos continuam com ela.`)) return;
  lista.splice(Number(b.dataset.i), 1);
  if (b.dataset.remover === "despesa") { delete estado.cfg.orcamentos[nome]; delete estado.cfg.subcategorias?.[nome]; estado.catAberta = null; }
  salvarCfg(`"${nome}" removida`);
});

function baixar(nome, conteudo, tipo) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

$("#btn-exportar").addEventListener("click", () => {
  const todos = [...estado.todos].sort((a, b) => a.data.localeCompare(b.data));
  const q = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
  const tipos = { receita: "Receita", despesa: "Despesa", transferencia: "Transferência" };
  const linhas = [["Data", "Tipo", "Descrição", "Categoria", "Subcategoria", "Conta", "Para a conta", "Fatura", "Valor", "Situação"].join(";")];
  todos.forEach((l) => linhas.push([
    dataBR(l.data), tipos[l.tipo], q(l.descricao), q(l.categoria), q(l.subcategoria), q(nomeConta(l.contaId)), q(l.destinoId ? nomeConta(l.destinoId) : ""),
    l.fatura ? nomeMes(l.fatura, true) : "", (l.tipo === "despesa" ? -l.valor : l.valor).toFixed(2).replace(".", ","), l.pago ? "Pago" : "Pendente"
  ].join(";")));
  baixar(`financas-${hojeISO()}.csv`, "\ufeff" + linhas.join("\r\n"), "text/csv;charset=utf-8");
  toast(`${todos.length} lançamentos exportados`);
});

const limparLanc = ({ criadoEm, alteradoEm, ...resto }) => resto;
$("#btn-backup").addEventListener("click", () => {
  baixar(`financas-backup-${hojeISO()}.json`, JSON.stringify({ versao: 3, criadoEm: new Date().toISOString(), config: estado.cfg, lancamentos: estado.todos.map(limparLanc) }, null, 2), "application/json");
  toast("Cópia de segurança baixada");
});

// ---------- Restaurar cópia de segurança ----------
$("#btn-restaurar").addEventListener("click", () => { $("#arquivo-backup").value = ""; $("#arquivo-backup").click(); });
$("#arquivo-backup").addEventListener("change", async (e) => {
  const arq = e.target.files[0];
  if (!arq) return;
  let dados;
  try {
    dados = JSON.parse(await arq.text());
    if (!dados || !Array.isArray(dados.lancamentos) || typeof dados.config !== "object") throw new Error();
  } catch { toast("Esse arquivo não é uma cópia de segurança válida."); return; }

  const assinatura = (l) => [l.tipo, l.data, Number(l.valor).toFixed(2), (l.descricao || "").toLowerCase(), l.contaId].join("|");
  const existentes = new Set(estado.todos.map(assinatura));
  const faltam = dados.lancamentos.filter((l) => !existentes.has(assinatura(l)));
  abrirForm({
    titulo: "Restaurar cópia de segurança",
    texto: `<p>Arquivo de <b>${dados.criadoEm ? dataBR(dados.criadoEm.slice(0, 10)) : "data desconhecida"}</b> com <b>${plural(dados.lancamentos.length, "lançamento", "lançamentos")}</b>
      e ${plural((dados.config.contas || []).length, "conta", "contas")}. Hoje você tem ${plural(estado.todos.length, "lançamento", "lançamentos")}.</p>`,
    ok: "Restaurar",
    campos: [{
      name: "modo", label: "Como restaurar", type: "select", value: "juntar",
      options: [
        { value: "juntar", label: `Juntar: adicionar só o que falta (${faltam.length} lançamentos)` },
        { value: "substituir", label: "Substituir tudo pelo que está no arquivo" }
      ],
      ajuda: "Substituir apaga os lançamentos atuais e não dá para desfazer. Na dúvida, baixe uma cópia antes."
    }],
    aoSalvar: async (v) => {
      const novos = (v.modo === "substituir" ? dados.lancamentos : faltam).map(({ id, excluidoEm, ...resto }) => resto);
      if (v.modo === "substituir") {
        if (!confirm("Apagar todos os lançamentos atuais e colocar os do arquivo no lugar?")) return false;
        await estado.store.removerVarios([...estado.todos, ...estado.lixeira].map((l) => l.id));
        estado.cfg = { ...structuredClone(CONFIG_PADRAO), ...dados.config };
      } else {
        juntarConfig(dados.config);
      }
      await estado.store.salvarConfig(estado.cfg);
      if (novos.length) await estado.store.adicionarVarios(novos);
      toast(`Restaurado: ${plural(novos.length, "lançamento", "lançamentos")}`);
      renderAtivo();
    }
  });
});

function juntarConfig(outra) {
  const cfg = estado.cfg;
  const unirPorId = (k) => { const ids = new Set((cfg[k] || []).map((x) => x.id)); (outra[k] || []).forEach((x) => !ids.has(x.id) && cfg[k].push(x)); };
  ["contas", "metas", "desejos", "emprestimos", "desafios"].forEach(unirPorId);
  ["despesa", "receita"].forEach((k) => (outra[k] || []).forEach((c) => !cfg[k].includes(c) && cfg[k].push(c)));
  Object.entries(outra.subcategorias || {}).forEach(([c, lista]) => {
    cfg.subcategorias[c] ??= [];
    lista.forEach((s) => !cfg.subcategorias[c].includes(s) && cfg.subcategorias[c].push(s));
  });
  cfg.orcamentos = { ...(outra.orcamentos || {}), ...cfg.orcamentos };
  cfg.grupos = { ...(outra.grupos || {}), ...cfg.grupos };
}

// ---------- Lixeira ----------
$("#btn-esvaziar").addEventListener("click", async () => {
  if (!confirm(`Apagar de vez ${plural(estado.lixeira.length, "lançamento", "lançamentos")} da lixeira? Não dá para desfazer.`)) return;
  try { await estado.store.removerVarios(estado.lixeira.map((l) => l.id)); toast("Lixeira esvaziada"); }
  catch (e) { toast(mensagemErro(e)); }
});

// ---------------------------------------------------------------------
//  BLOQUEIO COM PIN OU DIGITAL (vale para este aparelho)
// ---------------------------------------------------------------------
let pinDigitado = "";
let tentativas = 0;
let travadoAte = 0;
let desbloqueado = false;
let escondidoEm = 0;

const temPin = () => !!pref.ler("pin-hash");
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const deB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function hashPin(pin, sal) {
  const dados = new TextEncoder().encode(sal + ":" + pin);
  return b64(await crypto.subtle.digest("SHA-256", dados));
}

async function bioDisponivel() {
  try { return !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); }
  catch { return false; }
}

function verificarBloqueio() {
  if (!temPin() || desbloqueado) { $("#tela-bloqueio").hidden = true; return; }
  pinDigitado = "";
  desenharPin();
  $("#pin-erro").hidden = true;
  $("#btn-bio").style.visibility = pref.ler("bio-id") ? "visible" : "hidden";
  $("#tela-bloqueio").hidden = false;
  icones();
}

function desenharPin() {
  const tam = Number(pref.ler("pin-tam")) || 4;
  $("#pin-pontos").innerHTML = Array.from({ length: tam }, (_, i) => `<span class="${i < pinDigitado.length ? "cheio" : ""}"></span>`).join("");
}

function liberar() {
  desbloqueado = true;
  tentativas = 0;
  $("#tela-bloqueio").hidden = true;
}

async function teclaPin(d) {
  if (Date.now() < travadoAte) { erroPin(`Muitas tentativas. Espere ${Math.ceil((travadoAte - Date.now()) / 1000)} segundos.`); return; }
  const tam = Number(pref.ler("pin-tam")) || 4;
  if (pinDigitado.length >= tam) return;
  pinDigitado += d;
  desenharPin();
  if (pinDigitado.length < tam) return;
  const ok = (await hashPin(pinDigitado, pref.ler("pin-sal"))) === pref.ler("pin-hash");
  if (ok) { liberar(); return; }
  tentativas++;
  if (tentativas >= 5) { travadoAte = Date.now() + 30000; tentativas = 0; }
  erroPin("PIN errado. Tente de novo.");
}

function erroPin(msg) {
  const p = $("#pin-pontos");
  p.classList.remove("tremer"); void p.offsetWidth; p.classList.add("tremer");
  const e = $("#pin-erro");
  e.textContent = msg; e.hidden = false;
  pinDigitado = "";
  setTimeout(desenharPin, 300);
}

async function desbloquearComBio() {
  const id = pref.ler("bio-id");
  if (!id) return;
  try {
    await navigator.credentials.get({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      allowCredentials: [{ type: "public-key", id: deB64(id) }],
      userVerification: "required", timeout: 60000
    } });
    liberar();
  } catch { erroPin("Não deu para confirmar. Use o PIN."); }
}

async function renderSeguranca() {
  const pin = temPin(), bio = !!pref.ler("bio-id");
  $("#seg-status").textContent = pin
    ? `O app pede o PIN${bio ? " ou a digital" : ""} ao abrir neste aparelho e depois de 2 minutos fora dele.`
    : "Sem bloqueio. Crie um PIN para o app pedir senha ao abrir neste aparelho.";
  $("#btn-pin").innerHTML = `${ic("lock")}<span>${pin ? "Trocar PIN" : "Criar PIN"}</span>`;
  $("#btn-tirar-bloqueio").hidden = !pin;
  $("#btn-bio-ativar").hidden = !pin || bio || !(await bioDisponivel());
  icones();
}

$("#btn-pin").addEventListener("click", () => {
  abrirForm({
    titulo: temPin() ? "Trocar PIN" : "Criar PIN",
    texto: `<p>Use de 4 a 6 números. O PIN fica guardado só neste aparelho; se esquecer, é só sair e entrar de novo com o Google.</p>`,
    campos: [
      { name: "pin", label: "Novo PIN", type: "password", inputmode: "numeric", pattern: "\\d{4,6}", required: true, maxlength: 6 },
      { name: "confirma", label: "Repita o PIN", type: "password", inputmode: "numeric", pattern: "\\d{4,6}", required: true, maxlength: 6 }
    ],
    aoSalvar: async (v) => {
      if (!/^\d{4,6}$/.test(v.pin)) { toast("O PIN precisa ter de 4 a 6 números."); return false; }
      if (v.pin !== v.confirma) { toast("Os dois PINs não são iguais."); return false; }
      const sal = b64(crypto.getRandomValues(new Uint8Array(16)));
      pref.gravar("pin-sal", sal);
      pref.gravar("pin-hash", await hashPin(v.pin, sal));
      pref.gravar("pin-tam", String(v.pin.length));
      desbloqueado = true;
      toast("PIN salvo neste aparelho");
      renderSeguranca();
    }
  });
});

$("#btn-tirar-bloqueio").addEventListener("click", () => {
  abrirForm({
    titulo: "Tirar bloqueio",
    campos: [{ name: "pin", label: "Digite o PIN atual", type: "password", inputmode: "numeric", required: true, maxlength: 6 }],
    ok: "Tirar bloqueio",
    perigo: true,
    aoSalvar: async (v) => {
      if ((await hashPin(v.pin, pref.ler("pin-sal"))) !== pref.ler("pin-hash")) { toast("PIN errado."); return false; }
      ["pin-hash", "pin-sal", "pin-tam", "bio-id"].forEach(pref.apagar);
      toast("Bloqueio desligado");
      renderSeguranca();
    }
  });
});

$("#btn-bio-ativar").addEventListener("click", async () => {
  try {
    const cred = await navigator.credentials.create({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: "Minhas Finanças" },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: estado.usuario?.email || "usuario", displayName: estado.usuario?.nome || "Você" },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },
      timeout: 60000
    } });
    pref.gravar("bio-id", b64(cred.rawId));
    toast("Digital ou rosto ativado");
    renderSeguranca();
  } catch { toast("Não foi possível ativar a digital neste aparelho."); }
});

$("#tela-bloqueio").addEventListener("click", (e) => {
  const t = e.target.closest("[data-pin], [data-pin-apagar], [data-pin-bio]");
  if (!t) return;
  if (t.dataset.pin) teclaPin(t.dataset.pin);
  else if ("pinApagar" in t.dataset) { pinDigitado = pinDigitado.slice(0, -1); desenharPin(); }
  else desbloquearComBio();
});
document.addEventListener("keydown", (e) => {
  if ($("#tela-bloqueio").hidden) return;
  if (/^\d$/.test(e.key)) teclaPin(e.key);
  else if (e.key === "Backspace") { pinDigitado = pinDigitado.slice(0, -1); desenharPin(); }
});
$("#btn-esqueci-pin").addEventListener("click", async () => {
  if (!confirm("Para criar outro PIN você vai sair da conta e entrar de novo com o Google. Continuar?")) return;
  ["pin-hash", "pin-sal", "pin-tam", "bio-id"].forEach(pref.apagar);
  $("#tela-bloqueio").hidden = true;
  await estado.store.logout();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) escondidoEm = Date.now();
  else if (temPin() && escondidoEm && Date.now() - escondidoEm > 120000) { desbloqueado = false; verificarBloqueio(); }
});

// ---------------------------------------------------------------------
//  MODO PRIVACIDADE
// ---------------------------------------------------------------------
function aplicarPrivacidade() {
  const b = $("#btn-privado");
  b.innerHTML = ic(estado.privado ? "eye-off" : "eye");
  const t = estado.privado ? "Mostrar valores" : "Esconder valores";
  b.title = t;
  b.setAttribute("aria-label", t);
  icones();
}

// ---------------------------------------------------------------------
//  APLICATIVO (PWA)
// ---------------------------------------------------------------------
let pedidoInstalar = null;
const instalado = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

function renderInstalar() {
  const btn = $("#btn-instalar"), dica = $("#dica-instalar");
  btn.hidden = !pedidoInstalar || instalado();
  let txt = "";
  if (instalado()) txt = "Você já está usando o aplicativo instalado.";
  else if (!pedidoInstalar) {
    txt = /iphone|ipad|ipod/i.test(navigator.userAgent)
      ? 'No iPhone ou iPad: abra o site no Safari, toque em Compartilhar e depois em "Adicionar à Tela de Início".'
      : 'Se o botão não aparecer, abra o menu do navegador (⋮) e escolha "Instalar app" ou "Adicionar à tela inicial".';
  }
  dica.textContent = txt;
  dica.hidden = !txt;
}

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  pedidoInstalar = e;
  if (estado.aba === "ajustes") renderInstalar();
});
window.addEventListener("appinstalled", () => {
  pedidoInstalar = null;
  toast("Aplicativo instalado");
  if (estado.aba === "ajustes") renderInstalar();
});
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("./sw.js").catch((e) => console.warn("Service worker não registrado:", e));
}

// ---------------------------------------------------------------------
//  Eventos gerais
// ---------------------------------------------------------------------
$$(".menu-item").forEach((b) => b.addEventListener("click", () => irPara(b.dataset.aba)));

document.addEventListener("click", async (e) => {
  const alvo = (sel) => e.target.closest(sel);
  let el;
  if ((el = alvo("[data-selecionar]"))) {
    const id = el.dataset.selecionar;
    estado.selecionados.has(id) ? estado.selecionados.delete(id) : estado.selecionados.add(id);
    RENDER.lancamentos(); icones();
  }
  else if ((el = alvo("[data-lote]"))) acaoEmLote(el.dataset.lote);
  else if ((el = alvo("[data-fechar-dlg]"))) el.closest("dialog").close();
  else if ((el = alvo("[data-ir]"))) irPara(el.dataset.ir);
  else if ((el = alvo("[data-alternar]"))) alternarPago(el.dataset.alternar);
  else if ((el = alvo("[data-duplicar]"))) abrirDuplicar(el.dataset.duplicar);
  else if ((el = alvo("[data-editar]"))) abrirEditar(el.dataset.editar);
  else if ((el = alvo("[data-excluir]"))) abrirExcluir(el.dataset.excluir);
  else if ((el = alvo("[data-restaurar]"))) { await estado.store.atualizarVarios([el.dataset.restaurar], { excluidoEm: null }); toast("Lançamento restaurado"); }
  else if ((el = alvo("[data-apagar-de-vez]"))) { if (confirm("Apagar de vez? Não dá para desfazer.")) await estado.store.removerVarios([el.dataset.apagarDeVez]); }
  else if ((el = alvo("[data-pagar-fatura]"))) abrirPagarFatura(...el.dataset.pagarFatura.split("|"));
  else if ((el = alvo("[data-ver-fatura]"))) {
    const [cartaoId, fatura] = el.dataset.verFatura.split("|");
    estado.faturaAberta = { cartaoId, fatura };
    estado.mes = fatura;
    if (estado.aba !== "contas") irPara("contas"); else renderAtivo();
    setTimeout(() => $("#fatura-detalhe").scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }
  else if (alvo("[data-fechar-fatura]")) { estado.faturaAberta = null; renderAtivo(); }
  else if ((el = alvo("[data-editar-conta]"))) abrirConta(el.dataset.editarConta);
  else if ((el = alvo("[data-extrato]"))) { const id = el.dataset.extrato; irPara("lancamentos"); $("#f-conta").value = id; renderAtivo(); }
  else if ((el = alvo("[data-editar-meta]"))) abrirMeta(el.dataset.editarMeta);
  else if ((el = alvo("[data-meta-mov]"))) abrirMovMeta(...el.dataset.metaMov.split("|"));
  else if ((el = alvo("[data-reserva]"))) acaoReserva(el.dataset.reserva);
  else if ((el = alvo("[data-semana]"))) { const [id, n] = el.dataset.semana.split("|"); marcarSemana(id, Number(n)); }
  else if ((el = alvo("[data-dia-desafio]"))) { const [id, n] = el.dataset.diaDesafio.split("|"); marcarDiaDesafio(id, Number(n)); }
  else if ((el = alvo("[data-excluir-desafio]"))) {
    if (!confirm("Excluir este desafio?")) return;
    estado.cfg.desafios = estado.cfg.desafios.filter((d) => d.id !== el.dataset.excluirDesafio);
    salvarCfg("Desafio excluído");
  }
  else if ((el = alvo("[data-comprar-desejo]"))) comprarDesejo(el.dataset.comprarDesejo);
  else if ((el = alvo("[data-editar-desejo]"))) abrirDesejo(el.dataset.editarDesejo);
  else if ((el = alvo("[data-emp-pagar]"))) abrirPagamentoEmprestimo(el.dataset.empPagar);
  else if ((el = alvo("[data-emp-editar]"))) abrirEmprestimo(el.dataset.empEditar);
  else if ((el = alvo("[data-dia]"))) { estado.dia = estado.dia === el.dataset.dia ? null : el.dataset.dia; renderAtivo(); }
  else if (alvo("[data-limpar-dia]")) { estado.dia = null; renderAtivo(); }
  else if ((el = alvo("[data-filtrar-cat]"))) {
    const cat = el.dataset.filtrarCat;
    irPara("lancamentos");
    $("#f-categoria").value = cat;
    renderAtivo();
  }
  else if ((el = alvo("[data-acao-global]"))) {
    const a = el.dataset.acaoGlobal;
    if (a === "transferir") abrirNovo("transferencia");
    else if (a === "importar") abrirImportar();
    else if (a === "nova-conta") abrirConta(null, "banco");
    else if (a === "novo-cartao") abrirConta(null, "cartao");
    else if (a === "nova-meta") abrirMeta(null);
    else if (a === "novo-desafio") abrirDesafio();
    else if (a === "novo-desejo") abrirDesejo(null);
    else if (a === "novo-emprestimo") abrirEmprestimo(null);
  }
});

$("#modo-vista").addEventListener("change", (e) => { estado.vista = e.target.value; estado.dia = null; renderAtivo(); });
$("#btn-selecionar").addEventListener("click", () => {
  if (estado.selecionando) sairSelecao();
  else { estado.selecionando = true; estado.selecionados.clear(); renderAtivo(); }
});
$("#mes-anterior").addEventListener("click", () => mudarMes(somarMes(estado.mes, -1)));
$("#mes-proximo").addEventListener("click", () => mudarMes(somarMes(estado.mes, 1)));
$("#mes-atual").addEventListener("click", () => mudarMes(mesDeHoje()));
$("#ano-anterior").addEventListener("click", () => { estado.anoRel--; renderAtivo(); });
$("#ano-proximo").addEventListener("click", () => { estado.anoRel++; renderAtivo(); });
$("#btn-retro").addEventListener("click", () => abrirRetrospectiva(estado.mes));
["#f-busca", "#f-tipo", "#f-categoria", "#f-conta", "#f-status"].forEach((s) => $(s).addEventListener("input", () => { RENDER.lancamentos(); icones(); }));
$("#btn-menu").addEventListener("click", abrirMenu);
$("#sidebar-fundo").addEventListener("click", fecharMenu);

$("#btn-novo").addEventListener("click", () => abrirNovo());
$("#btn-novo-fab").addEventListener("click", () => abrirNovo());
$("#btn-privado").addEventListener("click", () => {
  estado.privado = !estado.privado;
  pref.gravar("privado", estado.privado ? "1" : "0");
  aplicarPrivacidade();
  renderAtivo();
  toast(estado.privado ? "Valores escondidos" : "Valores à mostra");
});
$("#btn-instalar").addEventListener("click", async () => {
  if (!pedidoInstalar) return;
  pedidoInstalar.prompt();
  await pedidoInstalar.userChoice;
  pedidoInstalar = null;
  renderInstalar();
});
$("#btn-sair").addEventListener("click", () => estado.store.logout());
$("#btn-login").addEventListener("click", async () => {
  $("#login-erro").hidden = true;
  try { await estado.store.login(); }
  catch (e) { if (!String(e?.code).includes("popup-closed")) mostrarErroLogin(mensagemErro(e)); }
});

aplicarPrivacidade();
iniciar();
