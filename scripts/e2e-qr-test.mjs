/**
 * Teste end-to-end do fluxo:
 * CADASTRO -> IDENTIFICAÇÃO -> QR CODE (decodificado de verdade) -> VALIDAÇÃO PÚBLICA -> RECUPERAÇÃO
 *
 * Uso: node scripts/e2e-qr-test.mjs [baseUrl]
 */
import jsQR from "jsqr";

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

/** Converte o SVG do QR Code (gerado pela lib `qrcode`) em uma matriz de módulos. */
function svgToMatrix(svg) {
  const viewBox = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
  if (!viewBox) throw new Error("viewBox não encontrado no SVG");
  const size = Number(viewBox[1]);
  const matrix = Array.from({ length: size }, () => new Uint8Array(size));

  // Considera apenas o path dos módulos escuros (o de fundo usa fill="#ffffff").
  for (const pathMatch of svg.matchAll(/<path\b([^>]*)\sd="([^"]+)"([^>]*)>/g)) {
    const attrs = `${pathMatch[1]} ${pathMatch[3]}`;
    const d = pathMatch[2];
    if (!/stroke=/.test(attrs)) continue; // ignora o retângulo de fundo

    // Parser mínimo de path: M/m (moveto) e h/H (linha horizontal).
    let cx = 0;
    let cy = 0;
    for (const tok of d.matchAll(/([MmhHvV])\s*(-?[\d.]+)(?:[,\s]+(-?[\d.]+))?/g)) {
      const cmd = tok[1];
      const a = Number(tok[2]);
      const b = tok[3] !== undefined ? Number(tok[3]) : undefined;

      if (cmd === "M") {
        cx = a;
        cy = b ?? cy;
      } else if (cmd === "m") {
        cx += a;
        cy += b ?? 0;
      } else if (cmd === "h" || cmd === "H") {
        const startX = cmd === "h" ? cx : cx;
        const len = cmd === "h" ? a : a - cx;
        const row = Math.floor(cy);
        for (let i = 0; i < Math.round(len); i++) {
          const col = Math.round(startX) + i;
          if (row >= 0 && row < size && col >= 0 && col < size) matrix[row][col] = 1;
        }
        cx = cmd === "h" ? cx + a : a;
      } else if (cmd === "v" || cmd === "V") {
        cy = cmd === "v" ? cy + a : a;
      }
    }
  }
  return { matrix, size };
}

/** Rasteriza a matriz e decodifica com jsQR — simula a leitura pela câmera. */
function decodeQrFromSvg(svg) {
  const { matrix, size } = svgToMatrix(svg);
  const scale = 8;
  const quiet = 4 * scale;
  const dim = size * scale + quiet * 2;
  const data = new Uint8ClampedArray(dim * dim * 4).fill(255);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!matrix[y][x]) continue;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const px = quiet + x * scale + dx;
          const py = quiet + y * scale + dy;
          const idx = (py * dim + px) * 4;
          data[idx] = 0;
          data[idx + 1] = 0;
          data[idx + 2] = 0;
        }
      }
    }
  }
  return jsQR(data, dim, dim);
}

function extractSvg(html) {
  const m = html.match(/<svg[\s\S]*?<\/svg>/);
  return m ? m[0] : null;
}

async function main() {
  const stamp = Date.now().toString().slice(-6);
  const cpfTeste = "39053344705"; // CPF válido (dígitos verificadores corretos)
  const placaTeste = "QRT1A99";
  const nomeTeste = "Maria Aparecida de Souza";
  const veiculoTeste = "Chevrolet Tracker";

  console.log(`\n▶ Base URL: ${BASE}`);
  console.log(`\n1) Criar associado pelo formulário/API existente`);

  const criar = await fetch(`${BASE}/api/associados`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      nome: nomeTeste,
      cpf: cpfTeste,
      veiculo: veiculoTeste,
      placa: placaTeste.toLowerCase(),
    }),
  });
  const criado = await criar.json();
  check("Cadastro criado (HTTP 201)", criar.status === 201, `status ${criar.status}`);
  const id = criado?.associado?.id;
  check("UUID retornado", Boolean(id), id ?? JSON.stringify(criado));
  if (!id) process.exit(1);
  check("Placa salva em maiúsculas", criado.associado.placa === placaTeste, criado.associado.placa);

  console.log(`\n2) Abrir identificação individual /associado/${id}`);
  const idPage = await fetch(`${BASE}/associado/${id}?novo=1`);
  const idHtml = await idPage.text();
  check("Página carregou (HTTP 200)", idPage.status === 200, `status ${idPage.status}`);
  check("Mostra 'Cadastro realizado com sucesso!'", idHtml.includes("Cadastro realizado com sucesso!"));
  check("Mostra nome", idHtml.includes(nomeTeste));
  check("Mostra veículo", idHtml.includes(veiculoTeste));
  check("Mostra placa", idHtml.includes(placaTeste));
  check("CPF mascarado (***.***.447-05)", idHtml.includes("***.***.447-05"));
  check("CPF completo NÃO aparece", !idHtml.includes(cpfTeste) && !idHtml.includes("390.533.447-05"));
  check("Botão 'Apresentar na portaria'", idHtml.includes("Apresentar na portaria"));
  check("Botão 'Salvar / Imprimir identificação'", idHtml.includes("Salvar / Imprimir identifica"));
  check("Botão 'Voltar'", idHtml.includes(">Voltar<"));
  check("Botão 'Novo cadastro'", idHtml.includes("Novo cadastro"));

  console.log(`\n3) Decodificar o QR Code renderizado (leitura real)`);
  const svg = extractSvg(idHtml);
  check("QR Code SVG presente na página", Boolean(svg));
  const decoded = svg ? decodeQrFromSvg(svg) : null;
  check("QR Code foi DECODIFICADO com sucesso", Boolean(decoded?.data), decoded?.data ?? "falhou");
  const esperado = `${BASE}/validar/${id}`;
  check("QR Code aponta exatamente para a URL de validação", decoded?.data === esperado, decoded?.data);
  const conteudo = decoded?.data ?? "";
  check(
    "QR Code NÃO contém dados pessoais",
    !conteudo.includes(cpfTeste) &&
      !conteudo.toUpperCase().includes(placaTeste) &&
      !conteudo.includes("Maria") &&
      !conteudo.includes("Tracker"),
    conteudo,
  );

  console.log(`\n4) Seguir a URL do QR Code (simula a câmera abrindo o navegador)`);
  const validar = await fetch(conteudo || esperado);
  const validarHtml = await validar.text();
  check("Página pública carregou (HTTP 200)", validar.status === 200, `status ${validar.status}`);
  check("Exibe 'ASSOCIADO VALIDADO'", /Associado validado/i.test(validarHtml));
  check("Exibe '✓ Cadastro válido'", validarHtml.includes("Cadastro válido"));
  check("Exibe nome do associado", validarHtml.includes(nomeTeste));
  check("Exibe veículo", validarHtml.includes(veiculoTeste));
  check("Exibe placa", validarHtml.includes(placaTeste));
  check("CPF mascarado na página pública", validarHtml.includes("***.***.447-05"));
  check(
    "CPF completo NUNCA exposto publicamente",
    !validarHtml.includes(cpfTeste) && !validarHtml.includes("390.533.447-05"),
  );

  console.log(`\n5) Modo portaria`);
  const portaria = await fetch(`${BASE}/associado/${id}/portaria`);
  const portariaHtml = await portaria.text();
  check("Modo portaria carregou (HTTP 200)", portaria.status === 200, `status ${portaria.status}`);
  check("Modo portaria tem QR Code", Boolean(extractSvg(portariaHtml)));
  check("Modo portaria mostra placa", portariaHtml.includes(placaTeste));
  check("Modo portaria mascara CPF", portariaHtml.includes("***.***.447-05"));

  console.log(`\n6) UUID inexistente`);
  const inexistente = await fetch(`${BASE}/validar/550e8400-e29b-41d4-a716-446655440000`);
  const inexistenteHtml = await inexistente.text();
  check("Retorna HTTP 404", inexistente.status === 404, `status ${inexistente.status}`);
  check("Mostra 'Cadastro não encontrado'", inexistenteHtml.includes("Cadastro não encontrado"));
  check(
    "Mostra mensagem amigável do QR inválido",
    inexistenteHtml.includes("Este QR Code não corresponde a um cadastro válido da AMABA."),
  );
  check(
    "Sem stack trace / erro técnico",
    !/at\s+\w+\s+\(/.test(inexistenteHtml) && !inexistenteHtml.includes("Unhandled"),
  );

  const malformado = await fetch(`${BASE}/validar/nao-e-um-uuid`);
  check("UUID malformado também retorna 404 amigável", malformado.status === 404, `status ${malformado.status}`);

  console.log(`\n7) Recuperação com CPF + PLACA`);
  const rec = await fetch(`${BASE}/api/associados/recuperar`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cpf: "390.533.447-05", placa: "qrt1a99" }),
  });
  const recData = await rec.json();
  check("Recuperação encontrou o cadastro (HTTP 200)", rec.status === 200, `status ${rec.status}`);
  check("Retornou o mesmo UUID", recData.id === id, recData.id);
  check(
    "Resposta NÃO devolve dados pessoais",
    !JSON.stringify(recData).includes(nomeTeste) && !JSON.stringify(recData).includes(cpfTeste),
  );

  const recErrada = await fetch(`${BASE}/api/associados/recuperar`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cpf: "390.533.447-05", placa: "XYZ9Z99" }),
  });
  const recErradaData = await recErrada.json();
  check("Placa errada → não encontrado (HTTP 404)", recErrada.status === 404, `status ${recErrada.status}`);
  check("Mensagem clara de não encontrado", String(recErradaData.error).includes("não encontrado"));

  const soCpf = await fetch(`${BASE}/api/associados/recuperar`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cpf: "390.533.447-05" }),
  });
  check("Somente CPF é rejeitado (HTTP 400)", soCpf.status === 400, `status ${soCpf.status}`);

  const porNome = await fetch(`${BASE}/api/associados/recuperar`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nome: nomeTeste }),
  });
  check("Consulta por nome é rejeitada (HTTP 400)", porNome.status === 400, `status ${porNome.status}`);

  console.log(`\n8) Página inicial e navegação`);
  const home = await fetch(`${BASE}/`);
  const homeHtml = await home.text();
  check("Home tem 'Cadastrar associado'", homeHtml.includes("Cadastrar associado"));
  check("Home tem 'Já sou associado'", homeHtml.includes("Já sou associado"));

  console.log(`\n${"─".repeat(52)}`);
  console.log(`RESULTADO: ${pass} passaram, ${fail} falharam`);
  console.log(`ID de teste criado: ${id}`);
  console.log(`${"─".repeat(52)}\n`);
  if (fail > 0) process.exit(1);
}

main().catch((err) => {
  console.error("Erro no teste:", err);
  process.exit(1);
});
