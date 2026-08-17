/**
 * Teste de integração end-to-end do Painel Administrativo.
 *
 * Uso: node scripts/e2e-admin-test.mjs [baseUrl]
 */

const BASE = process.argv[2] ?? "http://localhost:3000";
let pass = 0;
let fail = 0;

function check(label, ok, extra = "") {
  if (ok) {
    pass++;
    console.log(`  ✅ ${label}${extra ? ` — ${extra}` : ""}`);
  } else {
    fail++;
    console.log(`  ❌ ${label}${extra ? ` — ${extra}` : ""}`);
  }
}

async function runTests() {
  console.log(`\n▶ Iniciando testes do Painel Administrativo em: ${BASE}`);

  // 1. Tenta acessar a API administrativa sem login
  console.log(`\n1) Testando segurança: Acesso à lista sem autenticação`);
  const resListUnauth = await fetch(`${BASE}/api/admin/associados`);
  check("Rejeita listagem sem login (HTTP 401)", resListUnauth.status === 401, `status ${resListUnauth.status}`);

  // 2. Login com senha incorreta
  console.log(`\n2) Testando login: Senha incorreta`);
  const resLoginErrado = await fetch(`${BASE}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "senha_errada_amaba" }),
  });
  check("Recusa login incorreto (HTTP 401)", resLoginErrado.status === 401, `status ${resLoginErrado.status}`);

  // 3. Login com senha correta
  console.log(`\n3) Testando login: Senha correta`);
  const resLoginCorreto = await fetch(`${BASE}/api/admin/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "admin123" }),
  });
  check("Aceita login correto (HTTP 200)", resLoginCorreto.status === 200, `status ${resLoginCorreto.status}`);

  // Extrai cookies para manter a sessão administrativa
  const setCookie = resLoginCorreto.headers.get("set-cookie") || "";
  const cookieHeader = setCookie.split(";")[0] || "";
  check("Retornou cookie de sessão", cookieHeader.includes("amaba_admin_session"), cookieHeader);

  // 4. Listagem de associados autorizada
  console.log(`\n4) Testando listagem com login`);
  const resListAuth = await fetch(`${BASE}/api/admin/associados`, {
    headers: { Cookie: cookieHeader },
  });
  check("Lista autorizada com sucesso (HTTP 200)", resListAuth.status === 200, `status ${resListAuth.status}`);
  const listData = await resListAuth.json();
  check("Retornou estatísticas", typeof listData.stats === "object");
  check("Retornou array de itens", Array.isArray(listData.items));

  // 5. Cadastro manual pelo administrador
  console.log(`\n5) Testando cadastro manual pelo administrador`);
  const nomeAdmin = "Luiz Henrique de Oliveira";
  const cpfAdmin = "39053344705"; // CPF matematicamente válido
  const placaAdmin = "ETC5J03";
  const veiculoAdmin = "Fiat Argo";

  const resManualAdd = await fetch(`${BASE}/api/admin/associados`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookieHeader,
    },
    body: JSON.stringify({
      nome: nomeAdmin,
      cpf: cpfAdmin,
      veiculo: veiculoAdmin,
      placa: placaAdmin,
    }),
  });
  check("Cadastrou manualmente (HTTP 201)", resManualAdd.status === 201, `status ${resManualAdd.status}`);
  const manualData = await resManualAdd.json();
  if (resManualAdd.status !== 201) {
    console.log("Erro ao cadastrar manualmente:", JSON.stringify(manualData, null, 2));
  }
  const manualId = manualData.id;
  check("Retornou ID do novo associado", Boolean(manualId), manualId);

  // 6. Testando Pesquisa administrativa por nome, cpf, placa
  console.log(`\n6) Testando pesquisa por filtros`);
  const searchNome = await fetch(`${BASE}/api/admin/associados?q=Henrique`, {
    headers: { Cookie: cookieHeader },
  });
  const searchNomeData = await searchNome.json();
  check("Pesquisa por nome encontrou resultado", searchNomeData.items.some(i => i.id === manualId));

  const searchCpf = await fetch(`${BASE}/api/admin/associados?q=390.533`, {
    headers: { Cookie: cookieHeader },
  });
  const searchCpfData = await searchCpf.json();
  check("Pesquisa por CPF com pontos encontrou resultado", searchCpfData.items.some(i => i.id === manualId));

  const searchPlaca = await fetch(`${BASE}/api/admin/associados?q=etc5j`, {
    headers: { Cookie: cookieHeader },
  });
  const searchPlacaData = await searchPlaca.json();
  check("Pesquisa por placa minúscula encontrou resultado", searchPlacaData.items.some(i => i.id === manualId));

  // 7. Edição de associado
  console.log(`\n7) Testando edição do associado`);
  const resEdit = await fetch(`${BASE}/api/admin/associados`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookieHeader,
    },
    body: JSON.stringify({
      id: manualId,
      nome: "Luiz Henrique Editado",
      cpf: cpfAdmin,
      veiculo: "Fiat Argo Trekking",
      placa: placaAdmin,
      status: "ativo",
    }),
  });
  check("Editou dados com sucesso (HTTP 200)", resEdit.status === 200, `status ${resEdit.status}`);
  if (resEdit.status !== 200) {
    console.log("Erro ao editar:", await resEdit.text());
  }

  // Verifica se alterou
  const resVerifica = await fetch(`${BASE}/api/admin/associados?q=Editado`, {
    headers: { Cookie: cookieHeader },
  });
  const verificaData = await resVerifica.json();
  const editado = verificaData.items.find(i => i.id === manualId);
  check("Nome foi alterado", editado?.nome === "Luiz Henrique Editado", editado?.nome);
  check("Veículo foi alterado", editado?.veiculo === "Fiat Argo Trekking", editado?.veiculo);

  // 8. Inativação rápida do associado (PATCH)
  console.log(`\n8) Testando inativação de associado`);
  const resPatchInativo = await fetch(`${BASE}/api/admin/associados/${manualId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookieHeader,
    },
    body: JSON.stringify({ status: "inativo" }),
  });
  check("Inativou com sucesso (HTTP 200)", resPatchInativo.status === 200, `status ${resPatchInativo.status}`);
  if (resPatchInativo.status !== 200) {
    console.log("Erro ao inativar:", await resPatchInativo.text());
  }

  // 9. Verifica se a página pública de validação (/validar/[id]) reflete o status INATIVO
  console.log(`\n9) Testando validação pública de associado INATIVO`);
  const resValidarInativo = await fetch(`${BASE}/validar/${manualId}`);
  const htmlValidarInativo = await resValidarInativo.text();
  check("Página de validação carregou (HTTP 200)", resValidarInativo.status === 200, `status ${resValidarInativo.status}`);
  check("Contém texto 'Cadastro inativo'", htmlValidarInativo.includes("Cadastro inativo"));
  check("Contém mensagem 'Este associado não está autorizado para entrada.'", htmlValidarInativo.includes("Este associado não está autorizado para entrada."));
  check("Dados básicos (Nome) ainda aparecem", htmlValidarInativo.includes("Luiz Henrique Editado"));
  check("Dados básicos (Placa) ainda aparecem", htmlValidarInativo.includes(placaAdmin));

  // 10. Reativar o associado
  console.log(`\n10) Testando reativação do associado`);
  const resPatchAtivo = await fetch(`${BASE}/api/admin/associados/${manualId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Cookie: cookieHeader,
    },
    body: JSON.stringify({ status: "ativo" }),
  });
  check("Reativou com sucesso (HTTP 200)", resPatchAtivo.status === 200, `status ${resPatchAtivo.status}`);

  // Verifica se voltou a ser VÁLIDO
  const resValidarAtivo = await fetch(`${BASE}/validar/${manualId}`);
  const htmlValidarAtivo = await resValidarAtivo.text();
  check("Voltou a mostrar '✓ Cadastro válido'", htmlValidarAtivo.includes("Cadastro válido"));
  check("NÃO mostra mais erro de inativo", !htmlValidarAtivo.includes("não está autorizado para entrada"));

  // 11. Excluir o associado
  console.log(`\n11) Testando exclusão definitiva`);
  const resExcluir = await fetch(`${BASE}/api/admin/associados/${manualId}`, {
    method: "DELETE",
    headers: { Cookie: cookieHeader },
  });
  check("Excluiu com sucesso (HTTP 200)", resExcluir.status === 200, `status ${resExcluir.status}`);

  // Confirmar que o UUID excluído retorna 404 amigável
  const resValidarExcluido = await fetch(`${BASE}/validar/${manualId}`);
  check("Cadastro excluído retorna HTTP 404", resValidarExcluido.status === 404, `status ${resValidarExcluido.status}`);
  const htmlExcluido = await resValidarExcluido.text();
  check("Mostra 'Cadastro não encontrado'", htmlExcluido.includes("Cadastro não encontrado"));

  console.log(`\n${"─".repeat(52)}`);
  console.log(`RESULTADO DO ADMIN: ${pass} passaram, ${fail} falharam`);
  console.log(`${"─".repeat(52)}\n`);

  if (fail > 0) process.exit(1);
}

runTests().catch(err => {
  console.error("Erro ao executar testes do painel administrativo:", err);
  process.exit(1);
});
