// Teste automático das regras da comunidade. Roda no GitHub a cada envio, com um banco descartável.
// Nunca aponte para o site real: ele cria e remove contas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const port = Number(process.env.MOTORA_TEST_PORT || '3000');
assert.ok(Number.isInteger(port) && port > 0 && port <= 65535);
const root = `http://127.0.0.1:${port}/api/`;
const run = process.env.MOTORA_TESTES === '1';
const picture = async () =>
  new File([await readFile('public/icone-192.png')], 'foto.png', { type: 'image/png' });
const ficha = (extra = {}) => ({
  name: 'Motorista de Teste',
  email: `teste-${randomUUID()}@example.com`,
  city: 'Barretos',
  car: 'Chevrolet Onix',
  carYear: 2021,
  carColor: 'Branco',
  plate: 'ABC-1D23',
  platforms: ['Uber', '99'],
  periods: ['Noite (18h às 0h)'],
  ...extra,
});
function browser() {
  let cookie = '';
  async function call(path, status, options = {}) {
    const response = await fetch(root + path, {
      ...options,
      headers: { cookie, 'x-motora': '1', ...options.headers },
      redirect: 'error',
    });
    const text = await response.text();
    assert.equal(response.status, status, `${path}: ${text.slice(0, 200)}`);
    const value = response.headers.get('set-cookie');
    if (value) cookie = value.split(';')[0];
    return text.startsWith('{') || text.startsWith('[') ? JSON.parse(text) : text;
  }
  const json = (path, data, status = 200) =>
    call(path, status, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(data),
    });
  const form = (path, data, files = {}, status = 200) => {
    const body = new FormData();
    body.set('data', JSON.stringify(data));
    for (const [name, file] of Object.entries(files)) body.set(name, file);
    return call(path, status, { method: 'POST', body });
  };
  return {
    get: (path, status = 200) => call(path, status),
    json,
    form,
    act: (data, status = 200, file) =>
      file ? form('action', data, { file }, status) : json('action', data, status),
    admin: (data, files, status = 200) => form('admin', data, files, status),
  };
}

test('Comunidade privada: convite, aprovação, alarmes, relatos e sigilo', { skip: !run }, async () => {
  assert.ok(process.env.ADMIN_CODE, 'Defina um ADMIN_CODE descartável.');
  const admin = browser(),
    driver = browser(),
    guest = browser(),
    stranger = browser();
  const photos = async () => ({ selfie: await picture(), proof: await picture() });
  const password = randomUUID();

  // Primeiro acesso: só com o código certo e só uma vez.
  const owner = {
    op: 'setup',
    name: 'Ana Administradora',
    email: `adm-${randomUUID()}@example.com`,
    password,
  };
  await stranger.json('account', { ...owner, code: 'errado' }, 403);
  await admin.json('account', { ...owner, code: process.env.ADMIN_CODE });
  await stranger.json(
    'account',
    { ...owner, email: 'outro@example.com', code: process.env.ADMIN_CODE },
    403,
  );
  const start = await admin.get('community');
  assert.equal(start.me.role, 'admin');
  assert.equal(start.me.complete, false, 'O administrador também precisa completar a própria ficha.');

  // Sem convite não há cadastro, e a ficha precisa estar completa.
  const invite = start.me.inviteCode;
  await stranger.get('community', 401);
  const request = { op: 'apply', code: invite, password, consent: true, ...ficha() };
  await stranger.form('cadastro', { ...request, code: 'AAAAA-AAAAA' }, await photos(), 403);
  await stranger.form('cadastro', { ...request, consent: false }, await photos(), 400);
  await stranger.form('cadastro', request, { selfie: await picture() }, 400);
  await stranger.form('cadastro', request, { proof: await picture() }, 400);
  for (const missing of [
    { city: '' },
    { car: '' },
    { plate: '123' },
    { carYear: null },
    { platforms: [] },
    { periods: [] },
  ])
    await stranger.form('cadastro', { ...request, ...missing }, await photos(), 400);

  // Pedido enviado: pendente não enxerga nada até um administrador decidir.
  await driver.form('cadastro', request, await photos());
  assert.equal((await driver.get('account')).state, 'pendente');
  await driver.get('community', 401);
  await driver.get('admin', 401);
  await driver.act({ op: 'alarm', place: 'Curva do Aeroporto', kind: 'multa', note: '' }, 401);
  assert.equal((await admin.get('community')).pending, 1);
  const [file] = (await admin.get('admin')).filter((d) => d.status === 'pendente');
  assert.equal(file.plate, 'ABC1D23');
  assert.equal(file.invitedByName, owner.name);
  assert.ok(file.selfie && file.proof && file.photosAt && file.consentAt);
  await admin.admin({ op: 'refuse', id: file.id, note: 'O print está ilegível.' });
  const refused = await driver.get('account');
  assert.deepEqual([refused.state, refused.note], ['recusado', 'O print está ilegível.']);
  const { op, code, password: _, ...again } = request;
  await driver.form('cadastro', { op: 'resend', ...again }, { proof: await picture() });
  await admin.admin({ op: 'approve', id: file.id });
  const approved = (await admin.get('admin')).find((d) => d.id === file.id);

  // Motorista aprovado convida, mas não aprova, não cadastra, não edita e não remove.
  const me = (await driver.get('community')).me;
  assert.ok(me.inviteCode && me.inviteCode !== invite);
  await guest.form(
    'cadastro',
    { ...request, ...ficha({ name: 'Beto Barros' }), code: me.inviteCode },
    await photos(),
  );
  const beto = (await admin.get('admin')).find((d) => d.name === 'Beto Barros');
  assert.equal(beto.invitedByName, 'Motorista de Teste');
  await driver.get('admin', 403);
  await driver.admin({ op: 'approve', id: beto.id }, {}, 403);
  await driver.admin({ op: 'update', id: me.id, role: 'admin', ...ficha() }, {}, 403);
  await driver.admin({ op: 'create', role: 'motorista', consent: true, ...ficha() }, await photos(), 403);
  await driver.admin({ op: 'remove', id: beto.id }, {}, 403);
  await admin.admin({ op: 'approve', id: beto.id });

  // Dados pessoais ficam restritos aos administradores.
  const seen = JSON.stringify(await guest.get('community'));
  for (const secret of ['ABC1D23', request.email, 'secret', 'proof', 'selfie'])
    assert.ok(!seen.includes(secret), secret);
  const path = (url) => url.replace('/api/', '');
  await guest.get(path(approved.selfie), 404);
  await guest.get(path(approved.proof), 404);
  await guest.get(path(approved.avatar));
  await admin.get(path(approved.proof));

  // Alarme: quem, onde e quando; um por local; ciência e encerramento registrados.
  const { id: alarm } = await driver.act({
    op: 'alarm',
    place: 'Curva do Aeroporto',
    kind: 'multa',
    note: 'Teste',
  });
  await guest.act({ op: 'alarm', place: 'curva do  AEROPORTO', kind: 'multa', note: '' }, 409);
  await guest.act({ op: 'alarmAck', id: Number(alarm), answer: 'saindo' });
  await guest.act({ op: 'alarmEnd', id: Number(alarm), reason: 'falso' }, 403);
  await guest.act({ op: 'alarmEnd', id: Number(alarm), reason: 'liberado' });
  const record = (await admin.get('community')).alarms.find((a) => a.id === Number(alarm));
  assert.equal(record.userName, 'Motorista de Teste');
  assert.ok(Math.abs(Date.now() - record.created) < 60000);
  assert.deepEqual([record.acks[0].userName, record.acks[0].answer], ['Beto Barros', 'saindo']);
  assert.deepEqual([record.endedByName, record.endReason], ['Beto Barros', 'liberado']);

  // Denúncia: só o autor e os administradores veem; só administradores mudam a situação.
  const text = {
    op: 'report',
    kind: 'denuncia',
    title: 'Relato de teste',
    body: 'Descrição do que aconteceu.',
    place: 'Centro',
    involved: '',
  };
  const { id: report } = await driver.act(text, 200, await picture());
  assert.equal((await guest.get('community')).reports.length, 0);
  await guest.act({ op: 'reportNote', id: Number(report), body: 'Intruso' }, 404);
  await driver.act({ op: 'reportNote', id: Number(report), body: '', status: 'concluida' }, 403);
  await admin.act({ op: 'reportNote', id: Number(report), body: 'Recebido.', status: 'analise' });
  const [answer] = (await driver.get('community')).reports;
  assert.deepEqual([answer.status, answer.notes[0].userName], ['analise', owner.name]);
  await guest.get(path(answer.photo), 404);

  // Conversa privada não é aberta nem ao administrador.
  const chat = await driver.act({ op: 'direct', id: beto.id });
  await driver.act({ op: 'message', roomId: chat.id, body: 'Mensagem privada' }, 200, await picture());
  const [message] = (await guest.get(`community?room=${chat.id}`)).items;
  assert.equal(message.body, 'Mensagem privada');
  await admin.get(`community?room=${chat.id}`, 403);
  await admin.get(path(message.file), 404);

  // Senha provisória, suspensão e proteção do último administrador.
  const reset = await admin.admin({ op: 'password', id: beto.id });
  await guest.get('community', 401);
  await guest.json('account', { op: 'login', email: beto.email, password: reset.password });
  assert.equal((await guest.get('account')).state, 'senha');
  await guest.get('community', 401);
  await guest.json('account', { op: 'password', old: reset.password, password: randomUUID() });
  await guest.get('community');
  await admin.admin({ op: 'block', id: beto.id, on: true });
  await guest.get('community', 401);
  await admin.admin({ op: 'remove', id: start.me.id }, {}, 403);
  await admin.admin({ op: 'update', id: start.me.id, role: 'motorista', ...ficha() }, await photos(), 403);

  // Remover apaga a pessoa, mas o histórico permanece com nome, data e horário.
  await admin.admin({ op: 'remove', id: file.id });
  await driver.get('community', 401);
  const after = await admin.get('community');
  assert.ok(!after.people.some((p) => p.id === file.id));
  assert.equal(after.alarms[0].userName, 'Motorista de Teste');
  assert.equal(after.reports[0].userName, 'Motorista de Teste');
  await admin.get(path(after.reports[0].photo));
  const log = await admin.get('admin?ver=registros');
  for (const action of [
    'Pediu para entrar',
    'Recusou cadastro',
    'Aprovou cadastro',
    'Acionou alarme',
    'Encerrou alarme',
    'Registrou relato',
    'Removeu motorista',
  ])
    assert.ok(
      log.some((r) => r.action === action && r.at && r.actorName),
      action,
    );
});
