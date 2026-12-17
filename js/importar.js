// =====================================================================
//  LEITURA DE EXTRATOS (OFX e CSV)
//  Devolve uma lista de { data: "AAAA-MM-DD", descricao, valor, importId }
//  valor negativo = saída / compra, positivo = entrada.
// =====================================================================

export async function lerExtrato(arquivo) {
  if (!arquivo) throw new Error("Escolha um arquivo.");
  const texto = await lerTexto(arquivo);
  const lista = /<OFX>|<STMTTRN>/i.test(texto) ? lerOFX(texto) : lerCSV(texto);
  if (!lista.length) throw new Error("Não encontrei movimentações nesse arquivo. Confira se é um extrato OFX ou CSV.");
  return lista;
}

// Bancos brasileiros às vezes salvam em ISO-8859-1; tenta UTF-8 e cai para Windows-1252
async function lerTexto(arquivo) {
  const bytes = await arquivo.arrayBuffer();
  const utf8 = new TextDecoder("utf-8").decode(bytes);
  return utf8.includes("\uFFFD") ? new TextDecoder("windows-1252").decode(bytes) : utf8;
}

function limparDescricao(s) {
  return String(s || "").replace(/\s+/g, " ").trim().slice(0, 80) || "Sem descrição";
}

function idSimples(...partes) {
  // hash curto e estável para evitar importar duas vezes a mesma linha
  let h = 0;
  const s = partes.join("|");
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return "h" + (h >>> 0).toString(36);
}

// ---------------- OFX ----------------
function lerOFX(texto) {
  const tag = (bloco, nome) => {
    const m = bloco.match(new RegExp(`<${nome}>([^<\\r\\n]*)`, "i"));
    return m ? m[1].trim() : "";
  };
  const conta = tag(texto, "ACCTID");
  const blocos = texto.match(/<STMTTRN>[\s\S]*?(?=<\/STMTTRN>|<STMTTRN>|<\/BANKTRANLIST>)/gi) || [];
  return blocos.map((b) => {
    const dt = tag(b, "DTPOSTED");
    const data = dt.length >= 8 ? `${dt.slice(0, 4)}-${dt.slice(4, 6)}-${dt.slice(6, 8)}` : "";
    const valor = parseFloat(tag(b, "TRNAMT").replace(",", "."));
    const memo = tag(b, "MEMO"), nome = tag(b, "NAME");
    const descricao = limparDescricao(memo && nome && !memo.includes(nome) ? `${nome} ${memo}` : memo || nome);
    const fitid = tag(b, "FITID");
    return { data, valor, descricao, importId: fitid ? `ofx-${conta}-${fitid}` : idSimples(data, valor, descricao) };
  }).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x.data) && Number.isFinite(x.valor) && x.valor !== 0);
}

// ---------------- CSV ----------------
function separarLinha(linha, sep) {
  const campos = [];
  let atual = "", aspas = false;
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i];
    if (c === '"') { if (aspas && linha[i + 1] === '"') { atual += '"'; i++; } else aspas = !aspas; }
    else if (c === sep && !aspas) { campos.push(atual.trim()); atual = ""; }
    else atual += c;
  }
  campos.push(atual.trim());
  return campos;
}

function numeroBR(s) {
  let t = String(s || "").replace(/R\$|\s/g, "");
  let negativo = false;
  if (/^\(.*\)$/.test(t)) { negativo = true; t = t.slice(1, -1); }
  if (/[dD]$/.test(t)) { negativo = true; t = t.slice(0, -1); }   // "123,45 D" (débito)
  if (/[cC]$/.test(t)) t = t.slice(0, -1);
  if (t.includes(",") && t.includes(".")) t = t.lastIndexOf(",") > t.lastIndexOf(".") ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  else if (t.includes(",")) t = t.replace(",", ".");
  const v = parseFloat(t);
  return Number.isFinite(v) ? (negativo ? -Math.abs(v) : v) : NaN;
}

function dataBRparaISO(s) {
  const t = String(s || "").trim();
  let m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (m) {
    const ano = m[3].length === 2 ? "20" + m[3] : m[3];
    return `${ano}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  }
  m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : "";
}

function lerCSV(texto) {
  const linhas = texto.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
  if (!linhas.length) return [];
  const contar = (c) => (linhas[0].match(new RegExp(c === "\t" ? "\t" : "\\" + c, "g")) || []).length;
  const sep = [";", ",", "\t"].sort((a, b) => contar(b) - contar(a))[0];

  const cab = separarLinha(linhas[0], sep).map((c) => c.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
  const achar = (...nomes) => cab.findIndex((c) => nomes.some((n) => c.includes(n)));
  let iData = achar("data", "date");
  let iDesc = achar("descri", "historico", "lancamento", "estabelecimento", "title", "memo");
  let iValor = achar("valor", "amount", "quantia");
  const temCabecalho = iData >= 0 && iValor >= 0;
  if (!temCabecalho) { iData = 0; iDesc = 1; iValor = cab.length - 1; }
  if (iDesc < 0) iDesc = [0, 1, 2].find((i) => i !== iData && i !== iValor) ?? 1;

  // Faturas de cartão (ex.: Nubank) costumam vir com compras positivas
  const ehFaturaCartao = cab.some((c) => c.includes("title")) || (cab.includes("amount") && cab.includes("category"));

  // Linhas idênticas no mesmo dia ganham um contador, para não virarem uma só
  const vistas = {};
  return linhas.slice(temCabecalho ? 1 : 0).map((linha) => {
    const c = separarLinha(linha, sep);
    const data = dataBRparaISO(c[iData]);
    let valor = numeroBR(c[iValor]);
    if (ehFaturaCartao) valor = -valor;
    const descricao = limparDescricao(c[iDesc]);
    const chave = `${data}|${valor}|${descricao}`;
    vistas[chave] = (vistas[chave] || 0) + 1;
    return { data, valor, descricao, importId: idSimples(chave, vistas[chave]) };
  }).filter((x) => x.data && Number.isFinite(x.valor) && x.valor !== 0);
}

export const _teste = { lerOFX, lerCSV, numeroBR, dataBRparaISO };
