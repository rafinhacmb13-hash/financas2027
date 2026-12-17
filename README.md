# Minhas Finanças

Site de finanças pessoais feito em HTML, CSS e JavaScript puro, com **Firebase** (login com Google e banco de dados Firestore) e publicado de graça no **GitHub Pages**.

## O que ele faz

**Visão geral**
- Receitas, despesas, resultado e saldo do mês, com variação em relação ao mês anterior
- **Quanto posso gastar por dia** até o fim do mês, já descontando o que você quer guardar
- **Regra 50/30/20**: quanto da renda foi para necessidades, desejos e poupança
- **Avisos inteligentes**: contas vencidas, saldo que vai ficar negativo, limite quase no fim, gasto acima da média, cartão sem limite, assinatura mais cara, empréstimo para cobrar
- Vencimentos dos próximos 14 dias, orçamento por categoria e gráficos

**Lançamentos**
- Lista ou calendário, com busca e filtros
- Receitas, despesas, transferências, **subcategorias** (Moradia › Energia), repetição mensal, semanal, anual ou parcelada
- **Duplicar** um lançamento com um clique
- **Editar vários de uma vez**: marcar como pago, mudar categoria, conta ou data, excluir
- **Lixeira**: o que é excluído fica 30 dias e tem botão de desfazer
- **Importar extrato** OFX ou CSV, reconhecendo o que você já lançou à mão para não duplicar

**Contas e cartões**
- Saldo por conta, transferências, cartões com fatura, limite livre e pagamento da fatura

**Planejamento**
- **Metas** com **reserva de emergência** calculada pelos seus gastos essenciais
- **Desafios de economia**: 52 semanas, dias sem um gasto, gastar menos numa categoria
- **Lista de desejos** com prioridade, aviso de quando cabe no mês e a regra dos 30 dias
- **Quem me deve / quem eu devo**, com pagamento parcial, lembrete e cobrança pelo WhatsApp

**Relatórios**
- Fluxo de caixa do ano, **projeção dos próximos 12 meses**, patrimônio, assinaturas, **mapa de calor dos gastos** por dia da semana e gastos por categoria e subcategoria
- **Retrospectiva do mês**, que abre sozinha na primeira semana do mês seguinte

**Segurança e dados**
- **Bloqueio com PIN** e, se o aparelho tiver, **digital ou rosto**
- Modo privacidade (esconde os valores)
- Exportar para Excel, baixar e **restaurar cópia de segurança**
- Instala como aplicativo no celular e funciona sem internet

O visual usa **Tailwind CSS**, ícones **Lucide** e a fonte **Plus Jakarta Sans**, todos carregados por CDN (não precisa instalar nada).

---

## Estrutura dos arquivos

```
financas-pessoais/
├── index.html              ← a página
├── css/style.css           ← visual (cores, botões, cards, modais)
├── js/firebase-config.js   ← SUAS chaves do Firebase (você edita este)
├── js/store.js             ← leitura e gravação no Firebase
├── js/app.js               ← telas e regras do site
├── js/importar.js          ← leitura de extratos OFX/CSV
├── manifest.json           ← dados do aplicativo (nome, ícone, cores)
├── sw.js                   ← service worker (instalar e funcionar offline)
├── icons/                  ← logo (logo.svg) e ícones do aplicativo
├── firestore.rules         ← regras de segurança do banco
└── README.md
```

Enquanto `firebase-config.js` não estiver preenchido, o site abre em **modo demonstração** com dados de exemplo salvos só no navegador. Dá para testar tudo antes de configurar.

---

## Passo 1 — Testar no seu computador

O site usa módulos JavaScript, então **não abre com dois cliques no index.html**. Precisa de um servidor local. Escolha um jeito:

**VS Code (mais fácil):** instale a extensão **Live Server**, abra a pasta do projeto, clique com o botão direito no `index.html` e escolha **Open with Live Server**.

**Python:** abra o terminal dentro da pasta e rode:

```bash
python -m http.server 8000
```

Depois acesse `http://localhost:8000`.

---

## Passo 2 — Criar o projeto no Firebase

1. Entre em <https://console.firebase.google.com> com sua conta Google.
2. Clique em **Criar um projeto** (ou "Adicionar projeto"), dê um nome (ex.: `minhas-financas`) e avance. O Google Analytics pode ficar desligado.
3. Na tela inicial do projeto, clique no ícone **`</>`** (Web) para registrar um app.
4. Dê um apelido (ex.: `site`). **Não** precisa marcar Firebase Hosting. Clique em **Registrar app**.
5. Vai aparecer um bloco assim:

   ```js
   const firebaseConfig = {
     apiKey: "AIza...",
     authDomain: "minhas-financas.firebaseapp.com",
     projectId: "minhas-financas",
     storageBucket: "minhas-financas.firebasestorage.app",
     messagingSenderId: "1234567890",
     appId: "1:1234567890:web:abc123"
   };
   ```

6. Copie esses valores para o arquivo **`js/firebase-config.js`**, substituindo os de exemplo.

> Esses dados não são senha. Todo site com Firebase deixa eles visíveis no navegador. Quem protege seus dados são as regras do Passo 4.

---

## Passo 3 — Ativar o login com Google

1. No menu da esquerda: **Criação > Authentication** (ou "Autenticação") → **Vamos começar**.
2. Aba **Método de login** → **Google** → ligue a chave **Ativar**.
3. Escolha o e-mail de suporte (o seu) e clique em **Salvar**.

---

## Passo 4 — Criar o banco de dados (Firestore)

1. Menu da esquerda: **Criação > Firestore Database** → **Criar banco de dados**.
2. Se perguntar a edição, escolha **Standard**.
3. Local: **southamerica-east1 (São Paulo)**. Esse local não muda depois.
4. Escolha **Iniciar no modo de produção** e conclua.
5. Abra a aba **Regras**, apague tudo, cole o conteúdo do arquivo **`firestore.rules`** e clique em **Publicar**.

### Recomendado: deixar só o seu e-mail entrar

Como é para uso pessoal, vale travar em dois lugares:

- No `firestore.rules`, use a versão comentada que confere o e-mail (troque `seuemail@gmail.com` pelo seu) e publique de novo.
- No `js/firebase-config.js`, preencha `emailsPermitidos: ["seuemail@gmail.com"]`. Isso só muda a tela; a proteção de verdade é a regra do Firestore.

Agora teste de novo no `localhost`: clique em **Entrar com Google** e o site já salva no Firebase. (O `localhost` já vem autorizado.)

---

## Passo 5 — Subir no GitHub

1. Crie uma conta em <https://github.com> se ainda não tiver.
2. Clique em **New repository**, dê um nome (ex.: `financas`), deixe **Public** e clique em **Create repository**.

   > O GitHub Pages gratuito só publica repositórios **públicos**. Seu código fica visível, mas seus **dados não**: eles estão no Firestore, protegidos pelas regras. Para repositório privado com Pages é preciso o plano GitHub Pro.

3. Envie os arquivos por um destes jeitos:

**Pelo site (sem instalar nada):** na página do repositório, clique em **uploading an existing file**, arraste **o conteúdo** da pasta (o `index.html` precisa ficar na raiz, junto com as pastas `css` e `js`) e clique em **Commit changes**.

**Pelo terminal (com Git instalado):**

```bash
cd caminho/da/pasta/financas-pessoais
git init
git add .
git commit -m "Primeira versão"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/financas.git
git push -u origin main
```

---

## Passo 6 — Publicar com GitHub Pages

1. No repositório: **Settings → Pages**.
2. Em **Source**, escolha **Deploy from a branch**.
3. Branch **main**, pasta **/ (root)** → **Save**.
4. Espere 1 ou 2 minutos. O endereço aparece no topo da página, algo como:
   `https://SEU-USUARIO.github.io/financas/`

---

## Passo 7 — Autorizar o endereço no Firebase

Sem isso, o login dá erro de "domínio não autorizado".

1. Firebase → **Authentication → Configurações → Domínios autorizados**.
2. **Adicionar domínio** → digite `SEU-USUARIO.github.io` (sem `https://` e sem o `/financas`).
3. Salve. Pronto: abra o endereço do GitHub Pages e entre com sua conta Google.

---

## Instalar como aplicativo no celular

Depois de publicado no GitHub Pages (o recurso só funciona em endereço `https://` ou no `localhost`):

- **Android (Chrome):** abra o site, vá em **Ajustes → Instalar aplicativo**. Se o botão não aparecer, use o menu **⋮ → Instalar app**.
- **iPhone (Safari):** abra o site, toque em **Compartilhar** e depois em **Adicionar à Tela de Início**.
- **Computador (Chrome ou Edge):** clique no ícone de instalar que aparece na barra de endereço.

Sem internet, o app abre com a última cópia e os dados que o Firebase guardou no aparelho. O que você lançar offline sobe sozinho quando a conexão voltar.

## Primeiros passos no site

1. **Contas e cartões**: edite as contas de exemplo com o nome do seu banco e o **saldo inicial** (o que tem hoje). A partir daí o saldo é calculado sozinho.
2. Cadastre seus **cartões** com limite, **dia do fechamento** e **dia do vencimento**.
3. Em **Ajustes**, ajuste as categorias e coloque limites de gasto.
4. Lance as contas fixas do mês com **Repetir → Todo mês**.
5. Compras no cartão: escolha o cartão no campo "Conta / cartão". O site mostra em qual fatura ela vai cair. No dia de pagar, use **Pagar fatura**.
6. Para não digitar tudo, use **Importar extrato** (OFX é o formato mais confiável; quase todo banco oferece em "Exportar extrato").

---

## Sobre o bloqueio com PIN

O PIN e a digital ficam guardados só no aparelho onde você criou (cada celular ou computador tem o seu). Eles impedem que alguém com o seu celular na mão abra o app, mas não substituem a proteção de verdade, que são o login do Google e as regras do Firestore. Se esquecer o PIN, toque em "Esqueci o PIN": o app sai da conta e você entra de novo com o Google.

## Atualizar o site depois

Edite os arquivos e envie de novo para o GitHub (pelo site ou com `git add . && git commit -m "ajuste" && git push`). O GitHub Pages republica sozinho em cerca de 1 minuto.

O aplicativo sempre busca a versão nova quando tem internet. Mesmo assim, a cada atualização troque o número da versão na primeira linha útil do `sw.js` (ex.: `financas-v4` → `financas-v5`), para limpar as cópias antigas guardadas no celular. Se o navegador ainda mostrar a versão antiga, recarregue com **Ctrl + F5**.

---

## Quanto custa

Nada, no uso pessoal. O plano gratuito do Firebase (Spark) tem limites diários de leituras e gravações muito acima do que uma pessoa usa, e o GitHub Pages é gratuito para repositório público. Se um dia quiser conferir, os limites ficam em **Firebase → Uso e faturamento**.

---

## Problemas comuns

| O que aparece | O que fazer |
|---|---|
| Tela em branco abrindo o arquivo direto | Use um servidor local (Passo 1) |
| "Este endereço não está autorizado no Firebase" | Faça o Passo 7 |
| "O login com Google não está ativado" | Faça o Passo 3 |
| "Sem permissão no Firestore" | Publique as regras (Passo 4). Se usou a regra com e-mail, confira se o e-mail está certo |
| Janela de login não abre | Libere pop-ups para o site no navegador |
| Continua em "Modo demonstração" | O `firebase-config.js` ainda está com `COLE_AQUI` ou o arquivo novo não foi enviado ao GitHub |
| Importação não achou nada | Exporte o extrato em OFX; se for CSV, a primeira linha precisa ter colunas de data, descrição e valor |

---

## Como os dados ficam guardados

```
users/{seu-uid}/lancamentos/{id}   → cada receita, despesa ou transferência
users/{seu-uid}/config/geral       → contas, cartões, categorias, orçamentos e metas
```

Campos de um lançamento: `tipo` (receita, despesa ou transferencia), `descricao`, `valor`, `data`, `mes` (mês em que conta no resumo; no cartão é o mês da fatura), `contaId`, `destinoId` (transferência), `categoria`, `pago`, `fatura` (só compras no cartão), `pagoCom` (conta que pagou a fatura), `grupo` e `parcela` (repetições), `importId` (extratos).
