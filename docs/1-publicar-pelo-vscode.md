# 1. Publicar pelo VS Code

Você vai colocar o código no **GitHub** (onde o código fica guardado), ligar o GitHub à **Vercel** (que põe o site no ar) e criar o banco **Neon** (que guarda os dados). Não é preciso escrever código.

Os nomes de botões podem mudar um pouco com o tempo. Quando um botão estiver diferente, procure o mais parecido.

## Passo 1. Criar as contas

1. Crie uma conta em <https://github.com>.
2. Crie uma conta em <https://vercel.com> escolhendo **Continue with GitHub**. O banco Neon será criado por dentro da Vercel.

## Passo 2. Instalar os programas

1. **VS Code:** <https://code.visualstudio.com>. Baixe, instale e aceite as opções padrão.
2. **Git:** <https://git-scm.com/downloads>. Baixe, instale e aceite as opções padrão. Sem ele o VS Code não consegue enviar arquivos.
3. Feche e abra o VS Code.

Diga ao Git quem você é. No VS Code, abra o menu **Terminal → New Terminal**, cole uma linha por vez, troque pelos seus dados e aperte Enter:

```
git config --global user.name "Seu Nome"
git config --global user.email "seu-email-do-github@exemplo.com"
```

## Passo 3. Abrir o projeto

1. Baixe todos os arquivos deste projeto e coloque em uma pasta, por exemplo `Documentos/motora-barretos`. Se vier um arquivo `.zip`, extraia antes.
2. No VS Code, use **File → Open Folder** e escolha essa pasta.
3. Confira na lista da esquerda se aparecem `src`, `public`, `drizzle`, `docs` e `package.json`. Se aparecer só uma pasta dentro da outra, abra a de dentro.
4. Se o VS Code perguntar se você confia nos autores, responda **Yes**.

Não envie as pastas `node_modules` e `.next` nem o arquivo `.env`. O projeto já vem configurado para ignorá-los.

## Passo 4. Enviar para o GitHub

1. Clique no ícone de ramificação na barra da esquerda (**Source Control**) ou aperte `Ctrl+Shift+G`.
2. Clique em **Publish to GitHub**.
3. O navegador abre para você entrar no GitHub. Autorize o VS Code.
4. Aceite o nome `motora-barretos` e escolha **Publish to GitHub private repository**. Precisa ser **private**.
5. Se o VS Code perguntar quais arquivos incluir, deixe todos marcados, menos `.env`, se ele aparecer.
6. Espere a mensagem de sucesso e clique em **Open on GitHub**.
7. No GitHub, confira que o arquivo `.env` **não** está na lista.

Se o botão não aparecer, aperte `Ctrl+Shift+P`, digite `Publish to GitHub` e aperte Enter.

## Passo 5. Criar o site na Vercel

1. Em <https://vercel.com>, clique em **Add New → Project**.
2. Se pedir, clique em **Install** para dar acesso ao GitHub e escolha o repositório `motora-barretos`.
3. Clique em **Import** ao lado do projeto.
4. Abra **Environment Variables** e acrescente:
   - **Key:** `ADMIN_CODE`
   - **Value:** um código secreto longo, inventado por você, com pelo menos 20 letras e números. Anote em lugar seguro. Ele será pedido no primeiro acesso.
5. Clique em **Deploy**.

**Essa primeira publicação vai falhar, e está tudo bem:** ainda não existe banco de dados. Siga para o passo 6.

## Passo 6. Criar o banco Neon

1. No projeto da Vercel, abra a aba **Storage**.
2. Clique em **Create Database** e escolha **Neon**.
3. Escolha a região **São Paulo**, se aparecer. Aceite o plano gratuito para começar.
4. Na hora de conectar, selecione este projeto e marque pelo menos **Production**.
5. Conclua. A Vercel cria sozinha as variáveis `DATABASE_URL` e `DATABASE_URL_UNPOOLED`. Confira em **Settings → Environment Variables**.

## Passo 7. Publicar de novo

1. Abra a aba **Deployments**.
2. Na primeira linha, clique nos três pontos e em **Redeploy**.
3. Espere aparecer **Ready**. Nesse momento todas as tabelas já foram criadas.
4. Na página inicial do projeto, copie o endereço em **Domains**, parecido com `motora-barretos.vercel.app`. **Esse é o link do aplicativo.** Não use os endereços compridos da lista de publicações: eles podem pedir login da Vercel.

Agora siga para [2. Primeiro acesso do administrador](2-primeiro-acesso-administrador.md). **Faça isso antes de divulgar o link.**

## Como enviar mudanças depois

1. Altere os arquivos no VS Code e salve com `Ctrl+S`.
2. Abra **Source Control**, escreva uma descrição curta e clique em **Commit**. Se perguntar sobre incluir todas as mudanças, responda **Yes**.
3. Clique em **Sync Changes**.
4. A Vercel publica sozinha. Acompanhe em **Deployments**.

Os dados dos motoristas não são apagados quando você publica uma versão nova.

## Se você já tinha publicado a versão anterior

1. Copie os arquivos novos por cima dos antigos, na mesma pasta, e envie como mudança.
2. Crie a variável `ADMIN_CODE` só se ainda não houver administrador. A variável `INVITE_CODE` não é mais usada e pode ser apagada.
3. As contas existentes continuam valendo. Complete a ficha de cada uma em **Administração**, onde elas aparecem como “Ficha incompleta”.
