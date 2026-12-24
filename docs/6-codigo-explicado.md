# 6. Código explicado

O código completo está na pasta `src/`. Cada arquivo começa com uma linha dizendo o que ele faz. Use `Ctrl+P` no VS Code e digite o nome para abrir.

## Mudanças que você pode fazer sem saber programar

Mude só o texto entre aspas e envie como explicado no guia de publicação.

| Quero mudar | Arquivo | Procure por |
| --- | --- | --- |
| Local padrão do alarme | `src/lib/model.ts` | `alarmPlace` |
| Duração do alarme, em minutos | `src/lib/model.ts` | `alarmMinutes` |
| Nomes dos tipos de alarme | `src/lib/model.ts` | `alarmKinds` |
| Lista de plataformas | `src/lib/model.ts` | `platformOptions` |
| Lista de períodos (só antes de haver cadastros) | `src/lib/model.ts` | `periodOptions` |
| Mensagem do convite no WhatsApp | `src/ui/convite.tsx` | `const text` |
| Textos da página Ajuda | `src/ui/ajuda.tsx` | o próprio texto |
| Aviso de boas-vindas (antes do primeiro acesso) | `src/server/inicio.ts` | `Boas-vindas` |
| Logotipo e ícones | `public/` | `marca.svg`, `sinal.svg`, `icone-*.png` |

Para desfazer antes de enviar: em **Source Control**, clique na seta de desfazer ao lado do arquivo.

## Como as partes conversam

1. O celular abre `src/app/page.tsx`, que decide a tela.
2. As telas, em `src/ui/`, enviam ações para os endereços em `src/app/api/`.
3. O servidor, em `src/server/`, confere quem é a pessoa e se ela pode fazer aquilo.
4. O banco grava. O histórico vai para a tabela `audit`.
5. O canal ao vivo avisa os outros aparelhos, que buscam só o que mudou.

## Telas

| Arquivo | O que faz |
| --- | --- |
| `src/ui/app.tsx` | Monta o aplicativo: escolhe a tela, abre janelas e mostra avisos. |
| `src/ui/cadastro.tsx` | Login, primeiro acesso, convite, ficha completa e tela de espera. |
| `src/ui/alarme.tsx` | Botão de alarme, tela vermelha com sirene, faixa de alarme ativo e histórico. |
| `src/ui/sirene.ts` | Som e vibração do alarme. |
| `src/ui/relatos.tsx` | Denúncias, sugestões, reclamações e pedidos de correção. |
| `src/ui/admin.tsx` | Área do administrador: pendentes, fichas, senhas e registros. |
| `src/ui/convite.tsx` | Janela do convite pessoal. |
| `src/ui/ajuda.tsx` | Textos da página Ajuda. |
| `src/ui/account.tsx` | Minha conta, configurações, troca de senha e instruções de instalação. |
| `src/ui/agenda.tsx` | Agenda, reuniões, eventos e ações comunitárias. |
| `src/ui/board.tsx` | Mural de avisos, comentários e curtidas. |
| `src/ui/chat.tsx` | Lista de conversas e mensagens. |
| `src/ui/composer.tsx` | Campo de escrever: texto, foto, áudio e localização. |
| `src/ui/connection.ts` | Mantém os dados atualizados e trata falta de internet. |
| `src/ui/core.ts` | Funções comuns das telas: páginas, envio ao servidor, fotos e compartilhamento. |
| `src/ui/groups.tsx` | Grupos, lista de motoristas e perfil. |
| `src/ui/home.tsx` | Tela inicial. |
| `src/ui/navigation.tsx` | Menus, cabeçalho, busca e notificações. |
| `src/ui/push-toggle.tsx` | Botão que liga as notificações no aparelho. |
| `src/ui/session.ts` | Confere a entrada da pessoa sem recarregar a página. |
| `src/ui/shared.tsx` | Peças reaproveitadas: janelas, botões, fotos de perfil e formulários. |
| `src/ui/widgets.tsx` | Blocos da tela inicial: conversas, próximos eventos e grupos. |

## Endereços do site

| Arquivo | O que faz |
| --- | --- |
| `src/app/page.tsx` | Página única do aplicativo: descobre quem abriu e entrega a tela certa (login, ficha, espera ou comunidade). |
| `src/app/layout.tsx` | Moldura do site: título, ícones, cores do navegador e letras usadas. |
| `src/app/manifest.ts` | Dados que permitem instalar o app no Android, iPhone e computador. |
| `src/app/api/account/route.ts` | Entrar, sair, trocar senha e criar o primeiro administrador. |
| `src/app/api/cadastro/route.ts` | Recebe a ficha de quem foi convidado e o reenvio de fichas corrigidas. |
| `src/app/api/admin/route.ts` | Tudo o que só administradores fazem: aprovar, recusar, cadastrar, editar, suspender, remover e ler registros. |
| `src/app/api/action/route.ts` | Ações dos motoristas: alarmes, relatos, mensagens, mural, grupos, agenda e convite. |
| `src/app/api/community/route.ts` | Entrega os dados que o motorista pode ver e o histórico das conversas. |
| `src/app/api/live/route.ts` | Canal aberto que avisa os aparelhos na hora em que algo muda. |
| `src/app/api/media/[id]/route.ts` | Entrega fotos e áudios, conferindo se a pessoa pode ver cada arquivo. |
| `src/app/api/push/route.ts` | Liga e desliga as notificações de cada aparelho. |
| `src/app/api/health/route.ts` | Diz se o site e o banco estão funcionando. |

## Regras do servidor

| Arquivo | O que faz |
| --- | --- |
| `src/server/commands.ts` | Confere o formato de cada ação recebida antes de executá-la. |
| `src/server/data.ts` | Busca no banco o que cada pessoa pode ver. |
| `src/server/ficha.ts` | Regras da ficha obrigatória do motorista e liberação da conta aprovada. |
| `src/server/files.ts` | Confere, reduz e guarda fotos e áudios. |
| `src/server/inicio.ts` | Primeira abertura do site, códigos de convite e contagem de administradores. |
| `src/server/live.ts` | Avisa todos os aparelhos conectados quando algo muda. |
| `src/server/options.ts` | Configurações do servidor: sessão, cookie e código do primeiro acesso. |
| `src/server/push.ts` | Envia as notificações que chegam com o app fechado. |
| `src/server/registro.ts` | Livro de registros: grava quem fez, o quê, quando, de qual rede e aparelho. |
| `src/server/security.ts` | Senhas, sessões, níveis de acesso e limite de tentativas. |

## Banco e textos comuns

| Arquivo | O que faz |
| --- | --- |
| `src/db/index.ts` | Conexão com o banco de dados. |
| `src/db/schema.ts` | Desenho de todas as tabelas do banco. Mudou aqui? Gere a migração com: npx drizzle-kit generate |
| `src/lib/model.ts` | Tipos, textos e listas usados nas telas e no servidor: plataformas, períodos, tipos de alarme e de relato. |
| `src/instrumentation.ts` | Cria ou atualiza as tabelas quando o site é ligado no seu computador. |

## Aparência

| Arquivo | O que faz |
| --- | --- |
| `src/app/base.css` | Cores, letras, botões, janelas, menus e cabeçalho |
| `src/app/dashboard.css` | Tela inicial e mural |
| `src/app/community.css` | Agenda, grupos, motoristas, configurações e entrada |
| `src/app/conversation.css` | Conversas |
| `src/app/seguranca.css` | Alarme, relatos, ficha do motorista e administração |
| `src/app/globals.css` | Junta os outros arquivos de estilo |

A cor amarela é `--gold`, em `src/app/base.css`. O vermelho do alarme é `--alarm`, em `src/app/seguranca.css`.

## Outros arquivos

| Arquivo | O que faz |
| --- | --- |
| `public/sw.js` | Permite instalar, mostra as notificações e a tela sem internet |
| `drizzle/` | Comandos que criam e atualizam as tabelas |
| `tests/comunidade.test.mjs` | Teste automático das regras de acesso |
| `.github/workflows/validar.yml` | Faz o GitHub rodar os testes a cada envio |
| `vercel.json` | Região São Paulo e criação das tabelas na publicação |
| `package.json` | Lista das bibliotecas usadas |
| `.env.example` | Modelo das configurações secretas |
| `.gitignore` | O que nunca deve ser enviado ao GitHub |
