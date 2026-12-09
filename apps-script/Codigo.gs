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
