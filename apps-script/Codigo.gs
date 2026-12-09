/**
 * Raspadinha de Natal · Boutique de Aromas Jaraguá do Sul
 * Recebe os leads da página /raspadinha/ e grava na planilha.
 *
 * Como instalar: veja o arquivo LEIA-ME.md nesta mesma pasta.
 */

const ABA = "Leads Raspadinha";

const COLUNAS = [
  "Data/hora", "Nome", "WhatsApp", "Chamar no WhatsApp", "Cupom", "Prêmio",
  "Status", "Responsável", "Observações",
  "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term",
  "Página", "Dispositivo",
];

const STATUS = ["Novo", "Em contato", "Agendado", "Compareceu (cupom usado)", "Sem resposta", "Não tem interesse"];

/** Rode esta função UMA vez pelo editor (botão Executar) para montar a aba. */
function configurar() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(ABA) || ss.insertSheet(ABA);
  sh.getRange(1, 1, 1, COLUNAS.length).setValues([COLUNAS])
    .setFontWeight("bold").setBackground("#3b1f2b").setFontColor("#ffffff");
  sh.setFrozenRows(1);
  sh.setColumnWidth(1, 150); sh.setColumnWidth(2, 180); sh.setColumnWidth(3, 140);
  sh.setColumnWidth(4, 160); sh.setColumnWidth(5, 120); sh.setColumnWidth(7, 190); sh.setColumnWidth(9, 260);
  const regra = SpreadsheetApp.newDataValidation().requireValueInList(STATUS, true).setAllowInvalid(false).build();
  sh.getRange(2, 7, sh.getMaxRows() - 1, 1).setDataValidation(regra);
}

/** Teste rápido: abrir a URL /exec no navegador deve mostrar {"ok":true,...} */
function doGet() {
  return json({ ok: true, servico: "raspadinha-natal" });
}

function doPost(e) {
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const nome = limpar(d.nome, 80);
    const whats = String(d.whatsapp || "").replace(/\D/g, "");
    const cupom = limpar(d.cupom, 20);
    if (nome.length < 2 || !/^\d{2}9?\d{8}$/.test(whats) || !/^NATAL-[A-Z0-9]{5}$/.test(cupom)) {
      return json({ ok: false, erro: "dados inválidos" });
    }

    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      const sh = aba();
      const ultima = sh.getLastRow();

      // WhatsApp que já participou: bloqueia (1 participação por pessoa).
      // Compara DDD + 8 últimos dígitos: (47) 99999-8888 e (47) 9999-8888 contam como o mesmo.
      const chave = (n) => { const x = String(n).replace(/\D/g, ""); return x.slice(0, 2) + x.slice(-8); };
      if (ultima > 1) {
        const fones = sh.getRange(2, 3, ultima - 1, 1).getDisplayValues();
        const alvo = chave(whats);
        for (let i = 0; i < fones.length; i++) {
          if (chave(fones[i][0]) === alvo) return json({ ok: true, duplicado: true });
        }
      }

      const primeiro = nome.split(" ")[0];
      const msg = `Olá, ${primeiro}! Aqui é da Boutique de Aromas Jaraguá do Sul 🎄 ` +
        `Vimos que você ganhou um Spa das mãos na nossa Raspadinha de Natal (cupom ${cupom}). ` +
        `Qual o melhor dia e horário para você vir até a loja?`;
      const link = `https://wa.me/55${whats}?text=${encodeURIComponent(msg)}`;

      sh.appendRow([
        new Date(), nome, formatarFone(whats), "", cupom, limpar(d.premio, 40) || "Spa das mãos",
        "Novo", "", "",
        limpar(d.utm_source, 100), limpar(d.utm_medium, 100), limpar(d.utm_campaign, 150),
        limpar(d.utm_content, 150), limpar(d.utm_term, 150),
        limpar(d.pagina, 300), limpar(d.dispositivo, 20),
      ]);
      const linha = sh.getLastRow();
      // Link clicável (fórmula HYPERLINK não aceita textos longos como esse)
      sh.getRange(linha, 4).setRichTextValue(
        SpreadsheetApp.newRichTextValue().setText("💬 Chamar").setLinkUrl(link).build()
      );
      sh.getRange(linha, 1).setNumberFormat("dd/MM/yyyy HH:mm");
      return json({ ok: true, duplicado: false, cupom: cupom });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return json({ ok: false, erro: String(err) });
  }
}

/* ---------- auxiliares ---------- */
function aba() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(ABA);
  if (!sh) { configurar(); sh = ss.getSheetByName(ABA); }
  return sh;
}

function formatarFone(d) {
  return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
}

// Corta o texto e impede que algo enviado vire fórmula na planilha
function limpar(v, max) {
  let s = String(v == null ? "" : v).trim().slice(0, max);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ======================================================================
 * PAINEL PARA A DIRETORIA
 * Rode criarPainel() pelo editor (uma vez). A aba "Painel" se atualiza
 * sozinha a cada lead novo e a cada mudança de Status feita pelo time.
 * Para outro período, troque as datas nas células B4 (início) e D4 (fim).
 * ====================================================================== */
const PAINEL = "Painel";
const VINHO = "#3b1f2b", DOURADO = "#b8925a", BLUSH = "#f3e4dc", CINZA = "#7a6a70", LINHA = "#eadfd6";

function criarPainel() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  aba(); // garante que a aba de leads existe
  let sh = ss.getSheetByName(PAINEL);
  if (sh) {
    sh.getCharts().forEach((c) => sh.removeChart(c));
    sh.getRange("A1:Z200").breakApart();
    sh.clear();
  } else {
    sh = ss.insertSheet(PAINEL, 0);
  }

  const L = "'" + ABA + "'!";
  const r = (c) => `${L}$${c}$2:$${c}`;
  const NO_PERIODO = `(${r("A")}>=$B$4)*(${r("A")}<$D$4+1)`;
  const COMPARECEU = `(${r("G")}="Compareceu (cupom usado)")`;

  sh.getRange("A1:L200").setFontFamily("Arial").setFontSize(10).setVerticalAlignment("middle");
  sh.setHiddenGridlines(true);

  // Cabeçalho
  sh.getRange("A1:L1").merge().setValue("Painel · Raspadinha de Natal · Boutique de Aromas Jaraguá do Sul")
    .setFontSize(16).setFontWeight("bold").setFontColor("#ffffff").setBackground(VINHO);
  sh.setRowHeight(1, 44);
  sh.getRange("A2:L2").merge()
    .setValue("Atualiza sozinho a cada lead novo e quando o time muda o Status na aba \"Leads Raspadinha\". Para outro período, troque as datas abaixo.")
    .setFontColor(CINZA).setFontStyle("italic");

  // Período (mês atual por padrão)
  sh.getRange("A4").setValue("Período analisado:").setFontWeight("bold").setHorizontalAlignment("right");
  sh.getRange("B4").setFormula("=EOMONTH(TODAY(),-1)+1");
  sh.getRange("C4").setValue("até").setHorizontalAlignment("center");
  sh.getRange("D4").setFormula("=EOMONTH(TODAY(),0)");
  sh.getRange("B4:D4").setBackground(BLUSH).setFontWeight("bold");
  sh.getRange("B4").setNumberFormat("dd/MM/yyyy");
  sh.getRange("D4").setNumberFormat("dd/MM/yyyy");
  sh.getRange("F4").setValue("← mês atual por padrão; pode digitar outras datas").setFontColor(CINZA).setFontStyle("italic");

  // ---------- Resumo ----------
  titulo(sh, "A6:D6", "RESUMO DO PERÍODO");
  const resumo = [
    ["Leads captados", `=SUMPRODUCT(${NO_PERIODO})`, "pessoas que se cadastraram na raspadinha", "0"],
    ["Aguardando 1º contato", "=G8", "status \"Novo\": o time ainda não chamou", "0"],
    ["Já contatados pelo time", "=B7-B8", "qualquer status diferente de \"Novo\"", "0"],
    ["Agendaram visita", "=G10+G11", "status Agendado + Compareceu", "0"],
    ["Compareceram na loja", "=G11", "fizeram o Spa das mãos (cupom usado)", "0"],
    ["Taxa de contato", "=IFERROR(B9/B7,0)", "dos leads já receberam contato", "0.0%"],
    ["Taxa de agendamento", "=IFERROR(B10/B7,0)", "dos leads agendaram visita", "0.0%"],
    ["Taxa de comparecimento", "=IFERROR(B11/B7,0)", "dos leads foram até a loja (conversão final)", "0.0%"],
    ["Comparecimento de quem agendou", "=IFERROR(B11/B10,0)", "dos agendados realmente apareceram", "0.0%"],
    ["Média de leads por dia", "=IFERROR(B7/MAX(1,MIN($D$4,TODAY())-$B$4+1),0)", "no período, até hoje", "0.0"],
    ["Dia com mais leads", "=IF(MAX(L8:L69)=0,\"-\",INDEX(K8:K69,MATCH(MAX(L8:L69),L8:L69,0)))", "=IF(MAX(L8:L69)=0,\"\",MAX(L8:L69)&\" leads nesse dia\")", "dd/MM/yyyy"],
    ["Leads vindos de anúncio/link com UTM", `=SUMPRODUCT(${NO_PERIODO}*(${r("J")}<>""))`, "=IFERROR(ROUND(B18/B7*100)&\"% do total\",\"\")", "0"],
    ["Lead mais recente", `=IF(COUNT(${r("A")})=0,"-",MAX(${r("A")}))`, "data e hora do último cadastro", "dd/MM/yyyy HH:mm"],
    ["Total desde o início da ação", `=COUNT(${r("A")})`, "todos os leads, sem filtro de data", "0"],
  ];
  resumo.forEach((row, i) => {
    const n = 7 + i;
    sh.getRange(n, 1).setValue(row[0]);
    sh.getRange(n, 2).setFormula(row[1]).setNumberFormat(row[3]).setFontWeight("bold").setHorizontalAlignment("right");
    const c = sh.getRange(n, 3, 1, 2).merge();
    if (row[2].charAt(0) === "=") c.setFormula(row[2]); else c.setValue(row[2]);
    c.setFontColor(CINZA).setFontStyle("italic");
  });
  linhas(sh.getRange("A7:D20"));
  sh.getRange("B7").setFontSize(14).setFontColor(VINHO);
  sh.getRange("B11").setFontSize(14).setFontColor("#22a54f");
  sh.getRange("B14").setFontColor("#22a54f");

  // ---------- Funil por status ----------
  titulo(sh, "F6:H6", "FUNIL · LEADS POR STATUS");
  cab(sh, "F7:H7", ["Status", "Leads", "% do total"]);
  STATUS.forEach((s, i) => {
    const n = 8 + i;
    sh.getRange(n, 6).setValue(s);
    sh.getRange(n, 7).setFormula(`=SUMPRODUCT(${NO_PERIODO}*(${r("G")}=F${n}))`);
    sh.getRange(n, 8).setFormula(`=IFERROR(G${n}/$B$7,0)`).setNumberFormat("0.0%");
  });
  sh.getRange("F14").setValue("Total").setFontWeight("bold");
  sh.getRange("G14").setFormula("=SUM(G8:G13)").setFontWeight("bold");
  linhas(sh.getRange("F8:H14"));

  // ---------- Tabelas por dimensão (10 maiores do período) ----------
  tabela(sh, 24, 1, "POR CAMPANHA (utm_campaign)", "Campanha", "L", "(sem campanha / direto)", NO_PERIODO, COMPARECEU, r);
  tabela(sh, 24, 6, "POR ORIGEM (utm_source)", "Origem", "J", "(direto / sem UTM)", NO_PERIODO, COMPARECEU, r);
  tabela(sh, 38, 1, "POR ANÚNCIO / CRIATIVO (utm_content)", "Anúncio", "M", "(sem identificação)", NO_PERIODO, COMPARECEU, r);
  tabela(sh, 38, 6, "POR RESPONSÁVEL DO TIME", "Responsável", "H", "(sem responsável)", NO_PERIODO, COMPARECEU, r);
  tabela(sh, 52, 1, "POR DISPOSITIVO", "Dispositivo", "P", "(não informado)", NO_PERIODO, COMPARECEU, r);
  tabela(sh, 52, 6, "POR MÍDIA (utm_medium)", "Mídia", "K", "(sem mídia)", NO_PERIODO, COMPARECEU, r);

  // ---------- Leads por dia ----------
  titulo(sh, "K6:L6", "LEADS POR DIA");
  cab(sh, "K7:L7", ["Dia", "Leads"]);
  sh.getRange("K8").setFormula("=IFERROR(ARRAY_CONSTRAIN(SEQUENCE(MAX(1,MIN($D$4,TODAY())-$B$4+1),1,$B$4),62,1),\"\")");
  sh.getRange("L8").setFormula(`=ARRAYFORMULA(IF(K8:K69="","",COUNTIFS(${r("A")},">="&K8:K69,${r("A")},"<"&(K8:K69+1))))`);
  sh.getRange("K8:K69").setNumberFormat("dd/MM");

  // Larguras
  [[1, 250], [2, 110], [3, 120], [4, 110], [5, 24], [6, 230], [7, 90], [8, 110], [9, 90], [10, 24], [11, 80], [12, 60]]
    .forEach((p) => sh.setColumnWidth(p[0], p[1]));
  sh.setFrozenRows(4);

  localizar(sh); // planilha em português usa ";" entre os argumentos das fórmulas

  // ---------- Gráficos (à direita das tabelas) ----------
  const graf = (tipo, a1, linha, tit, extra) => {
    let b = sh.newChart().setChartType(tipo).addRange(sh.getRange(a1)).setNumHeaders(1)
      .setPosition(linha, 14, 0, 0)
      .setOption("title", tit).setOption("width", 560).setOption("height", 320)
      .setOption("colors", [VINHO, DOURADO, "#22a54f", "#d9bf7f", "#9a6b7d", "#c9c0b8"])
      .setOption("legend", { position: tipo === Charts.ChartType.PIE ? "right" : "none" });
    Object.keys(extra || {}).forEach((k) => { b = b.setOption(k, extra[k]); });
    sh.insertChart(b.build());
  };
  graf(Charts.ChartType.PIE, "F7:G13", 6, "Leads por status", { pieHole: 0.45 });
  graf(Charts.ChartType.COLUMN, "K7:L69", 24, "Leads por dia");
  graf(Charts.ChartType.BAR, "F25:G35", 42, "Leads por origem");

  ss.setActiveSheet(sh);
  ss.moveActiveSheet(1);
}

function titulo(sh, a1, texto) {
  sh.getRange(a1).merge().setValue(texto).setFontWeight("bold").setFontColor("#ffffff").setBackground(VINHO);
}

function cab(sh, a1, valores) {
  sh.getRange(a1).setValues([valores]).setFontWeight("bold").setBackground(BLUSH).setFontColor(VINHO);
}

function linhas(range) {
  range.setBorder(null, null, true, null, null, true, LINHA, SpreadsheetApp.BorderStyle.SOLID);
}

// Tabela "item | Leads | Compareceram | Conversão" com os 10 maiores do período
function tabela(sh, linha, col, tituloTxt, nomeItem, coluna, vazio, NO_PERIODO, COMPARECEU, r) {
  titulo(sh, sh.getRange(linha, col, 1, 4).getA1Notation(), tituloTxt);
  cab(sh, sh.getRange(linha + 1, col, 1, 4).getA1Notation(), [nomeItem, "Leads", "Compareceram", "Conversão"]);
  const norm = `IF(${r(coluna)}="","${vazio}",${r(coluna)})`;
  sh.getRange(linha + 2, col).setFormula(
    `=IFERROR(QUERY(FILTER(${norm},${NO_PERIODO}),"select Col1, count(Col1) group by Col1 order by count(Col1) desc limit 10 label count(Col1) ''",0),"Sem leads no período")`
  );
  for (let i = 0; i < 10; i++) {
    const n = linha + 2 + i;
    const item = sh.getRange(n, col).getA1Notation();
    const qtd = sh.getRange(n, col + 1).getA1Notation();
    const comp = sh.getRange(n, col + 2).getA1Notation();
    sh.getRange(n, col + 2).setFormula(`=IF(${qtd}="","",SUMPRODUCT(${NO_PERIODO}*(${norm}=${item})*${COMPARECEU}))`);
    sh.getRange(n, col + 3).setFormula(`=IF(${qtd}="","",IFERROR(${comp}/${qtd},0))`).setNumberFormat("0.0%");
  }
  linhas(sh.getRange(linha + 2, col, 10, 4));
}

// Em planilhas com vírgula decimal (pt-BR etc.) as fórmulas usam ";" entre argumentos
function localizar(sh) {
  const loc = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetLocale();
  if (!/^(pt|es|fr|de|it|nl|ru|pl|tr|id|da|sv|nb|no|fi|cs|sk|hu|ro|el|uk|vi)/.test(loc)) return;
  const rg = sh.getRange("A1:L80");
  rg.getFormulas().forEach((linha, i) => linha.forEach((fx, j) => {
    if (!fx) return;
    let out = "", aspas = false;
    for (const ch of fx) { if (ch === '"') aspas = !aspas; out += (!aspas && ch === ",") ? ";" : ch; }
    if (out !== fx) rg.getCell(i + 1, j + 1).setFormula(out);
  }));
}
