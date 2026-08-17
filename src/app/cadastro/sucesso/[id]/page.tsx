import { redirect } from "next/navigation";

/**
 * Rota legada da etapa anterior.
 * A confirmação de cadastro agora acontece na identificação individual.
 */
export default async function SucessoRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/associado/${id}?novo=1`);
}
