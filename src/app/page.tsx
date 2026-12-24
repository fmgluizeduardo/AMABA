// Página única do aplicativo: descobre quem abriu e entrega a tela certa (login, ficha, espera ou comunidade).
import { Motora } from '@/ui/app';
import { snapshot } from '@/server/data';
import { adminCount, findInvite, initialize } from '@/server/inicio';
import { setupCode } from '@/server/options';
import { pushKey } from '@/server/push';
import { account, currentToken, gateOf } from '@/server/security';

export const dynamic = 'force-dynamic';
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ convite?: string | string[] }>;
}) {
  await initialize();
  const { convite } = await searchParams;
  const user = await account(await currentToken());
  const allowed = user && !user.blocked ? user : null;
  const gate = allowed && gateOf(allowed);
  const [initial, admins, invite, key] = await Promise.all([
    allowed && !gate ? snapshot(allowed) : null,
    adminCount(),
    typeof convite === 'string' ? findInvite(convite) : null,
    pushKey(),
  ]);
  return (
    <Motora
      initial={initial}
      gate={gate}
      options={{
        setup: !admins,
        setupReady: !!setupCode(),
        pushKey: key,
        invite: invite && { code: invite.code, name: invite.name },
      }}
    />
  );
}
