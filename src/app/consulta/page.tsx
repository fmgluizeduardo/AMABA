import { redirect } from "next/navigation";

/** Rota legada — a consulta agora é feita em /recuperar (CPF + placa). */
export default function ConsultaRedirect() {
  redirect("/recuperar");
}
