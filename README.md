# Motora Barretos

Aplicativo privado da comunidade de motoristas de aplicativo de Barretos. Entra quem foi convidado, enviou a ficha completa e foi aprovado por um administrador.

## Comece por aqui

| Ordem | Documento | Para quê |
| --- | --- | --- |
| 1 | [Publicar pelo VS Code](docs/1-publicar-pelo-vscode.md) | Colocar o site no ar, do zero, sem saber programar |
| 2 | [Primeiro acesso do administrador](docs/2-primeiro-acesso-administrador.md) | Criar a sua conta de administrador |
| 3 | [Manual do administrador](docs/3-manual-do-administrador.md) | Aprovar, cadastrar, editar, remover, responder relatos |
| 4 | [Manual do motorista](docs/4-manual-do-motorista.md) | Instalar, usar o alarme, convidar. Pode enviar ao grupo |
| 5 | [Banco de dados](docs/5-banco-de-dados.md) | O que cada tabela guarda |
| 6 | [Código explicado](docs/6-codigo-explicado.md) | O que faz cada arquivo e onde mudar textos |
| 7 | [Problemas comuns](docs/7-problemas-comuns.md) | Soluções para as falhas mais prováveis |
| 8 | [Custos, privacidade e cuidados](docs/8-custos-privacidade-e-cuidados.md) | Leia antes de liberar para o grupo |

## Quem pode fazer o quê

| Ação | Motorista | Moderador | Administrador |
| --- | :-: | :-: | :-: |
| Conversar, publicar, criar grupos, agendar | Sim | Sim | Sim |
| Acionar, responder e encerrar alarme | Sim | Sim | Sim |
| Convidar motoristas | Sim | Sim | Sim |
| Registrar denúncia ou sugestão e ver as próprias | Sim | Sim | Sim |
| Fixar avisos e apagar conteúdo de outros | Não | Sim | Sim |
| **Aprovar, cadastrar, editar, suspender e remover motoristas** | Não | Não | **Sim** |
| Ver placa, e-mail, selfie original e print da Uber | Não | Não | Sim |
| Ler e responder todas as denúncias | Não | Não | Sim |
| Consultar e baixar os registros | Não | Não | Sim |

Essas regras são conferidas no servidor a cada ação, não apenas escondendo botões.

## Resumo técnico

Next.js (App Router), TypeScript, PostgreSQL com Drizzle ORM, hospedagem Vercel e banco Neon. As tabelas são criadas automaticamente a cada publicação pelas migrações da pasta `drizzle/`. O GitHub executa os testes de `tests/` a cada envio, com um banco descartável.

Para rodar no computador: copie `.env.example` para `.env.local`, preencha `DATABASE_URL` e use `npm install` e `npm run dev`. As tabelas são criadas ao ligar. Com um banco instalado no próprio computador e sem `ADMIN_CODE`, o código do primeiro acesso é `MOTORA-LOCAL`.
