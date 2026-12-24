# 5. Banco de dados

São **18 tabelas**, criadas automaticamente. Você **não precisa** rodar nenhum comando: a Vercel executa as migrações da pasta `drizzle/` a cada publicação, e o que já existe é preservado.

| Arquivo | O que faz |
| --- | --- |
| `drizzle/0000_inicial.sql` | Cria as tabelas da primeira versão |
| `drizzle/0001_comunidade_privada.sql` | Acrescenta ficha, convites, alarmes, relatos e registros |
| `drizzle/0002_remove_demonstracao.sql` | Retira as colunas da antiga demonstração |
| `src/db/schema.ts` | Desenho atual das tabelas, usado pelo código |

Não altere nem apague os arquivos da pasta `drizzle/`. Para mudar uma tabela, edite `src/db/schema.ts` e rode `npx drizzle-kit generate`: um arquivo novo é criado.

Para olhar os dados: Vercel → **Storage** → banco Neon → abrir no Neon → **Tables**. Prefira sempre alterar pelo aplicativo, porque mudanças feitas direto no banco não entram nos registros.

## Pessoas e acesso

### `drivers`

Motoristas, administradores e pedidos de entrada: ficha completa, situação, nível, convite e análise.

<details><summary>Ver colunas</summary>

| Coluna | Tipo | Obrigatória |
| --- | --- | :-: |
| `id` | texto | Sim |
| `name` | texto | Sim |
| `email` | texto | Não |
| `secret` | texto | Não |
| `role` | texto | Sim |
| `avatar` | texto | Não |
| `car` | texto | Sim |
| `blocked` | sim/não | Sim |
| `created` | data e hora | Sim |
| `last_seen` | data e hora | Sim |
| `last_alert` | data e hora | Sim |
| `status` | texto | Sim |
| `city` | texto | Sim |
| `car_year` | número | Não |
| `car_color` | texto | Sim |
| `plate` | texto | Sim |
| `platforms` | lista | Sim |
| `periods` | lista | Sim |
| `selfie` | texto | Não |
| `proof` | texto | Não |
| `photos_at` | data e hora | Não |
| `consent_at` | data e hora | Não |
| `invite_code` | texto | Não |
| `invited_by` | texto | Não |
| `invited_by_name` | texto | Sim |
| `review_note` | texto | Sim |
| `reviewed_at` | data e hora | Não |
| `reviewed_by_name` | texto | Sim |
| `must_change` | sim/não | Sim |

</details>

### `sessions`

Aparelhos conectados. Guarda só um código embaralhado, válido por 30 dias.

<details><summary>Ver colunas</summary>

| Coluna | Tipo | Obrigatória |
| --- | --- | :-: |
| `token` | texto | Sim |
| `user_id` | texto | Sim |
| `expires` | data e hora | Sim |

</details>

### `push_subscriptions`

Aparelhos que autorizaram notificações.

<details><summary>Ver colunas</summary>

| Coluna | Tipo | Obrigatória |
| --- | --- | :-: |
| `id` | texto | Sim |
| `session` | texto | Sim |
| `endpoint` | texto | Sim |
| `p256dh` | texto | Sim |
| `auth` | texto | Sim |
| `created` | data e hora | Sim |

</details>

## Segurança e histórico

### `alarms`

Cada alarme: local, tipo, quem acionou, quando, posição, quem encerrou e motivo.

<details><summary>Ver colunas</summary>

| Coluna | Tipo | Obrigatória |
| --- | --- | :-: |
| `id` | número | Sim |
| `place` | texto | Sim |
| `kind` | texto | Sim |
| `note` | texto | Sim |
| `lat` | número decimal | Não |
| `lng` | número decimal | Não |
| `user_id` | texto | Não |
| `user_name` | texto | Sim |
| `created` | data e hora | Sim |
| `ended_at` | data e hora | Não |
| `ended_by_id` | texto | Não |
| `ended_by_name` | texto | Sim |
| `end_reason` | texto | Não |
| `ip` | texto | Sim |
| `device` | texto | Sim |

</details>

### `alarm_acks`

Quem respondeu a cada alarme, o que respondeu e quando.

<details><summary>Ver colunas</summary>

| Coluna | Tipo | Obrigatória |
| --- | --- | :-: |
| `id` | número | Sim |
| `alarm_id` | número | Sim |
| `user_id` | texto | Não |
| `user_name` | texto | Sim |
| `answer` | texto | Sim |
| `created` | data e hora | Sim |

</details>

### `reports`

Denúncias, sugestões, reclamações e pedidos de correção. O número é o protocolo.

<details><summary>Ver colunas</summary>

| Coluna | Tipo | Obrigatória |
| --- | --- | :-: |
| `id` | número | Sim |
| `kind` | texto | Sim |
| `title` | texto | Sim |
| `body` | texto | Sim |
| `place` | texto | Sim |
| `happened` | data e hora | Não |
| `involved` | texto | Sim |
| `lat` | número decimal | Não |
| `lng` | número decimal | Não |
| `photo` | texto | Não |
| `status` | texto | Sim |
| `user_id` | texto | Não |
| `user_name` | texto | Sim |
| `ip` | texto | Sim |
| `device` | texto | Sim |
| `created` | data e hora | Sim |

</details>

### `report_notes`

Respostas e mudanças de situação de cada relato.

<details><summary>Ver colunas</summary>

| Coluna | Tipo | Obrigatória |
| --- | --- | :-: |
| `id` | número | Sim |
| `report_id` | número | Sim |
| `user_id` | texto | Não |
| `user_name` | texto | Sim |
| `body` | texto | Sim |
| `status` | texto | Não |
| `created` | data e hora | Sim |

</details>

### `audit`

Livro de registros: quem fez, o quê, quando, detalhes, rede e aparelho.

<details><summary>Ver colunas</summary>

| Coluna | Tipo | Obrigatória |
| --- | --- | :-: |
| `id` | número | Sim |
| `at` | data e hora | Sim |
| `actor_id` | texto | Não |
| `actor_name` | texto | Sim |
| `action` | texto | Sim |
| `target` | texto | Sim |
| `details` | texto | Sim |
| `ip` | texto | Sim |
| `device` | texto | Sim |

</details>

## Conversas e arquivos

### `rooms`

Grupos e conversas privadas.

<details><summary>Ver colunas</summary>

| Coluna | Tipo | Obrigatória |
| --- | --- | :-: |
| `id` | texto | Sim |
| `name` | texto | Sim |
| `description` | texto | Sim |
| `photo` | texto | Não |
| `owner_id` | texto | Sim |
| `pair` | texto | Não |
| `created` | data e hora | Sim |

</details>

### `members`

Quem participa de cada conversa e até onde leu.

<details><summary>Ver colunas</summary>

| Coluna | Tipo | Obrigatória |
| --- | --- | :-: |
| `room_id` | texto | Sim |
| `user_id` | texto | Sim |
| `read_to` | número | Sim |
| `joined` | data e hora | Sim |

</details>

### `messages`

Mensagens de texto, foto e áudio.

<details><summary>Ver colunas</summary>

| Coluna | Tipo | Obrigatória |
| --- | --- | :-: |
| `id` | número | Sim |
| `room_id` | texto | Sim |
| `user_id` | texto | Sim |
| `body` | texto | Sim |
| `file` | texto | Não |
| `duration` | número | Sim |
| `kind` | texto | Sim |
| `reply_to` | número | Não |
| `created` | data e hora | Sim |

</details>

### `media`

Fotos e áudios. “restricted” marca o que só o dono e os administradores podem ver.

<details><summary>Ver colunas</summary>

| Coluna | Tipo | Obrigatória |
| --- | --- | :-: |
| `id` | texto | Sim |
| `owner_id` | texto | Sim |
| `room_id` | texto | Não |
| `mime` | texto | Sim |
| `data` | arquivo | Sim |
| `created` | data e hora | Sim |
| `restricted` | sim/não | Sim |

</details>

## Comunidade

### `posts`

Avisos do mural.

<details><summary>Ver colunas</summary>

| Coluna | Tipo | Obrigatória |
| --- | --- | :-: |
| `id` | texto | Sim |
| `user_id` | texto | Sim |
| `title` | texto | Sim |
| `body` | texto | Sim |
| `photo` | texto | Não |
| `pinned` | sim/não | Sim |
| `created` | data e hora | Sim |

</details>

### `comments`

Comentários do mural.

<details><summary>Ver colunas</summary>

| Coluna | Tipo | Obrigatória |
| --- | --- | :-: |
| `id` | texto | Sim |
| `post_id` | texto | Sim |
| `user_id` | texto | Sim |
| `body` | texto | Sim |
| `created` | data e hora | Sim |

</details>

### `reactions`

Curtidas e publicações salvas.

<details><summary>Ver colunas</summary>

| Coluna | Tipo | Obrigatória |
| --- | --- | :-: |
| `post_id` | texto | Sim |
| `user_id` | texto | Sim |
| `kind` | texto | Sim |

</details>

### `activities`

Reuniões, eventos e ações.

<details><summary>Ver colunas</summary>

| Coluna | Tipo | Obrigatória |
| --- | --- | :-: |
| `id` | texto | Sim |
| `user_id` | texto | Sim |
| `title` | texto | Sim |
| `description` | texto | Sim |
| `kind` | texto | Sim |
| `place` | texto | Sim |
| `start` | data e hora | Sim |
| `link` | texto | Sim |
| `photo` | texto | Não |
| `room_id` | texto | Não |
| `created` | data e hora | Sim |

</details>

### `participants`

Presenças confirmadas.

<details><summary>Ver colunas</summary>

| Coluna | Tipo | Obrigatória |
| --- | --- | :-: |
| `activity_id` | texto | Sim |
| `user_id` | texto | Sim |

</details>

## Sistema

### `settings`

Chaves das notificações e contador de alterações. Não apague.

<details><summary>Ver colunas</summary>

| Coluna | Tipo | Obrigatória |
| --- | --- | :-: |
| `key` | texto | Sim |
| `value` | texto | Sim |

</details>

## O que acontece ao remover um motorista

São apagados: ficha, fotos, sessões, mensagens, publicações, comentários e presenças. Permanecem: `alarms`, `alarm_acks`, `reports`, `report_notes` e `audit`, que guardam uma cópia do nome. Grupos e compromissos criados por ele passam para o administrador que fez a remoção.
