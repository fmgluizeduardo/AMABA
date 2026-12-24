# 2. Primeiro acesso do administrador

Faça isso logo depois de publicar, antes de enviar o link a alguém.

1. Abra o link do aplicativo, por exemplo `https://motora-barretos.vercel.app`.
2. Como ainda não existe administrador, aparece a tela **Primeiro acesso**.
3. Preencha:
   - **Código do primeiro acesso:** o valor que você colocou em `ADMIN_CODE` na Vercel.
   - **Nome e sobrenome**, **e-mail** e uma **senha** com pelo menos 8 caracteres.
4. Clique em **Criar administrador**. Você já entra na comunidade.

<img src="imagens/primeiro-acesso.webp" width="700" alt="Tela Primeiro acesso, com código, nome, e-mail e senha">

A tela de primeiro acesso **desaparece para sempre** depois disso. Ninguém mais consegue criar administrador por ela, mesmo que descubra o código. Nas próximas vezes, entre com e-mail e senha.

## Logo depois de entrar

<img src="imagens/admin-inicio.webp" width="700" alt="Tela inicial do administrador com os lembretes">

1. Na tela inicial, clique em **Completar** e preencha a sua própria ficha. Ela é exigida de todos.
2. Em **Receba alarmes com o app fechado**, clique em **Ativar** e permita as notificações.
3. Instale o app no celular. Veja o [manual do motorista](4-manual-do-motorista.md).
4. Convide ou cadastre os primeiros motoristas. Veja o [manual do administrador](3-manual-do-administrador.md).
5. Assim que possível, torne outra pessoa de confiança administradora. Se você perder o acesso, ela gera uma senha nova para você.

## Perdi a senha e sou o único administrador

1. Na Vercel, abra **Storage**, entre no banco Neon e procure **Open in Neon** (ou **Open in Neon Console**).
2. No Neon, abra **SQL Editor**, cole a linha abaixo e clique em **Run**:

```sql
update drivers set role = 'motorista' where role = 'admin' and id <> 'central';
```

3. Abra o site de novo. A tela **Primeiro acesso** volta a aparecer.
4. Use o mesmo `ADMIN_CODE` e **o mesmo e-mail**. Sua conta volta a ser administradora, com a senha nova, sem perder nada.
