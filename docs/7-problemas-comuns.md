# 7. Problemas comuns

## Na publicação

**A primeira publicação falhou na Vercel.** É esperado enquanto o banco não existe. Crie o banco (passo 6) e use **Redeploy**.

**Falhou mesmo com o banco.** Em **Settings → Environment Variables**, confirme que existem `DATABASE_URL` e `DATABASE_URL_UNPOOLED` marcadas para **Production**. Variável criada depois da publicação só vale após um novo **Redeploy**.

**A tela diz que falta a variável ADMIN_CODE.** Crie a variável em **Settings → Environment Variables** e faça **Redeploy**.

**“Código do primeiro acesso incorreto”.** Copie o valor de `ADMIN_CODE` de novo, sem aspas. Se você mudou o valor, faça **Redeploy**.

**O link pede login da Vercel.** Você abriu o endereço comprido de uma publicação. Use o endereço curto em **Domains**.

**O VS Code diz que não encontra o Git.** Instale o Git (passo 2) e reabra o VS Code.

**“Make sure you configure your user.name and user.email”.** Rode os dois comandos do passo 2.

**O e-mail do GitHub avisou que o teste falhou.** Isso não derruba o site no ar. Abra a aba **Actions** do repositório e leia a linha em vermelho.

## No uso

**A sirene não tocou.** Verifique o volume e o modo silencioso, toque uma vez na tela depois de abrir o app e use **Alarmes → Testar**. O navegador só libera som depois do primeiro toque.

**Não chegou notificação com o app fechado.** Confira a chave em **Configurações**. No iPhone, o app precisa estar instalado. Economia de bateria e “Não perturbe” podem segurar o aviso. Quem sai da conta deixa de receber.

**Instalei no iPhone e pediu login de novo.** É normal. O app instalado guarda a entrada separada do Safari.

**O convite não funciona.** O dono pode ter criado outro, ou foi suspenso. Peça um link novo. Também dá para digitar o código em **Tenho um convite**.

**A foto não envia.** Use JPG ou PNG. Prints muito grandes podem ser recortados antes.

**A placa é recusada.** Use sete caracteres: `ABC1234` ou `ABC1D23`.

**O site parou para todos.** Veja na Vercel e no Neon se o plano gratuito atingiu o limite. Leia [custos](8-custos-privacidade-e-cuidados.md). O endereço `/api/health` responde `{"ok":true}` quando site e banco funcionam.
