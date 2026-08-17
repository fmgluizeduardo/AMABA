# AMABA — Associação de Motoristas de Aplicativos de Barretos

Sistema de cadastro de associados com identificação digital e QR Code de validação pública.

## Stack

Next.js (App Router) · TypeScript · Tailwind CSS · PostgreSQL (Neon) · Drizzle ORM · Zod · qrcode

## Rodando localmente (VS Code)

```bash
npm install
cp .env.local.example .env.local   # preencha DATABASE_URL com a string do Neon
npx drizzle-kit push               # cria a tabela `associados`
npm run dev
```

Acesse `http://localhost:3000`.

## Variáveis de ambiente

| Variável              | Obrigatória | Descrição                                                                 |
| --------------------- | ----------- | ------------------------------------------------------------------------- |
| `DATABASE_URL`        | Sim         | Connection string do Neon. Usada **somente no servidor**.                   |
| `NEXT_PUBLIC_APP_URL` | Não         | Domínio público usado no QR Code. Se vazio, a origem é detectada automaticamente. |

## Deploy na Vercel

1. Importe o repositório na Vercel.
2. Em *Settings → Environment Variables*, defina `DATABASE_URL` (Neon) e, opcionalmente, `NEXT_PUBLIC_APP_URL` (ex.: `https://amaba.vercel.app`).
3. Deploy. Nenhuma credencial fica no código.

## Rotas

| Rota                          | Descrição                                                  |
| ----------------------------- | ---------------------------------------------------------- |
| `/`                           | Página inicial                                              |
| `/cadastro`                   | Formulário de cadastro                                      |
| `/associado/[id]`             | Identificação individual com QR Code                        |
| `/associado/[id]/portaria`    | Modo de apresentação (alto contraste)                       |
| `/validar/[id]`               | Página pública de validação (destino do QR Code)            |
| `/recuperar`                  | Recuperação do cadastro por CPF **+** placa                 |
| `POST /api/associados`        | Criação de associado                                        |
| `POST /api/associados/recuperar` | Localiza o UUID a partir de CPF + placa                  |

## Teste end-to-end

Com o servidor rodando:

```bash
node scripts/e2e-qr-test.mjs http://localhost:3000
```

O script cria um associado, **decodifica de verdade** o QR Code renderizado na página
(rasterizando o SVG e lendo com `jsQR`) e valida todo o fluxo público.

## Privacidade

- O QR Code contém **apenas** a URL de validação — nenhum dado pessoal.
- O CPF é sempre exibido mascarado (`***.***.123-45`).
- A recuperação exige CPF **e** placa; não há consulta por nome.
