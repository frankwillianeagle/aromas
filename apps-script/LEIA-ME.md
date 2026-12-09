# Raspadinha de Natal → Planilha (Google Apps Script)

Liga a página `/raspadinha/` a uma planilha Google. Cada pessoa que preenche o formulário vira uma linha, com cupom, link pronto para chamar no WhatsApp e status para o time acompanhar.

## Instalação (uma vez, ~5 minutos)

1. Crie uma planilha nova no Google Sheets, por exemplo **"Raspadinha de Natal · Jaraguá do Sul"**.
2. Na planilha, abra **Extensões → Apps Script**.
3. Apague o conteúdo do arquivo `Código.gs` e cole todo o conteúdo de [`Codigo.gs`](Codigo.gs). Salve.
4. No topo do editor, escolha a função **`configurar`** e clique em **Executar**. Autorize o acesso quando o Google pedir. Isso cria a aba **Leads Raspadinha** com o cabeçalho e a lista de status.
5. Clique em **Implantar → Nova implantação**:
   - Tipo: **App da Web**
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**
   - Clique em **Implantar** e copie a **URL do app da Web** (termina em `/exec`).
6. Cole essa URL em `raspadinha/config.js`, no campo `SCRIPT_URL`, e publique o site.

Teste: abra a URL `/exec` no navegador. Deve aparecer `{"ok":true,"servico":"raspadinha-natal"}`.

## O que cai na planilha

| Coluna | O que é |
|---|---|
| Data/hora | Quando a pessoa se cadastrou |
| Nome, WhatsApp | Dados do formulário |
| Chamar no WhatsApp | Link que abre a conversa com mensagem pronta |
| Cupom | Código único (`NATAL-XXXXX`) que a pessoa leva na loja |
| Prêmio | Spa das mãos |
| Status | Novo, Em contato, Agendado, Compareceu (cupom usado), Sem resposta, Não tem interesse |
| Responsável, Observações | Para o time preencher |
| utm_* | Origem do anúncio (vem da URL da campanha) |
| Página, Dispositivo | De onde e em que aparelho a pessoa veio |

- **Um cupom por WhatsApp:** se o mesmo número tentar de novo, a página mostra o cupom que ele já ganhou e não cria outra linha.
- **Na loja:** procure o código do cupom na coluna **Cupom** e mude o status para **Compareceu (cupom usado)**.

## Se mudar o código depois

Toda alteração no script precisa de **Implantar → Gerenciar implantações → editar (lápis) → Versão: Nova versão → Implantar**. Assim a URL continua a mesma.

## Painel para a diretoria (aba "Painel")

Já criado na planilha. Para recriar do zero (por exemplo, numa planilha nova): no Apps Script, escolha a função `criarPainel` e clique em Executar.

- Por padrão mostra o mês atual. Para outro período, digite as datas nas células B4 (início) e D4 (fim).
- Atualiza sozinho a cada lead novo e quando o time muda o Status, o Responsável etc. na aba "Leads Raspadinha".
- Mostra: leads captados, funil por status, taxas de contato, agendamento e comparecimento, média por dia, melhor dia, e tabelas por campanha, origem, anúncio, mídia, responsável e dispositivo, com gráficos.
