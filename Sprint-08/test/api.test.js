import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import { criarApp } from '../src/app.js';
import { bancoLocal } from '../src/armazenamento.js';
import { abrirBanco } from '../src/banco.js';
import { cadastrarUsuario } from '../src/usuarios.js';

test('Autenticação, erros HTTP e CRUD da papelaria', async t => {
  const db = abrirBanco(':memory:');
  const app = criarApp(db, randomBytes(32).toString('hex'));
  const servidor = app.listen(0, '127.0.0.1');
  t.after(() => {
    servidor.close();
    db.close();
  });
  await once(servidor, 'listening');
  const base = `http://127.0.0.1:${servidor.address().port}`;
  const senha = randomBytes(20).toString('hex');

  async function requisitar(rota, status, { method = 'GET', dados, token } = {}) {
    const headers = {};
    if (dados !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    const resposta = await fetch(base + rota, { method, headers, body: JSON.stringify(dados) });
    assert.equal(resposta.status, status, `${method} ${rota}`);
    if (status === 204) return;
    const corpo = await resposta.json();
    if (status >= 400) {
      assert.equal(corpo.status, status);
      assert.deepEqual(Object.keys(corpo), ['status', 'error', 'message', 'details', 'timestamp']);
    }
    return corpo;
  }

  const cadastro = { nome: 'Ana', email: 'ana@exemplo.test', senha };
  const produto = { nome: 'Agenda', categoria: 'papelaria', preco: 22.19, ativo: true };
  const usuario = await requisitar('/register', 201, { method: 'POST', dados: cadastro });
  assert.equal(usuario.perfil, 'comum');
  assert(!('senha_hash' in usuario));
  assert.notEqual(db.prepare('SELECT senha_hash FROM usuarios WHERE id = ?').get(usuario.id).senha_hash, senha);

  const comum = (await requisitar('/login', 200, { method: 'POST', dados: cadastro })).token;
  assert.deepEqual(await requisitar('/perfil', 200, { token: comum }), usuario);
  await requisitar('/perfil', 401);
  await requisitar('/produtos', 403, { method: 'POST', dados: produto, token: comum });
  const erro = await requisitar('/register', 400, { method: 'POST', dados: { ...cadastro, email: 'invalido' } });
  assert.equal(erro.error, 'VALIDATION_ERROR');
  await requisitar('/produtos/99999', 404);

  const lista = await requisitar('/produtos?limit=2&categoria=eletronicos&sort=preco&order=desc', 200);
  assert.equal(lista.data.length, 2);
  assert(lista.data[0].preco >= lista.data[1].preco);
  assert(lista.meta.next.includes('categoria=eletronicos'));

  const credenciaisAdmin = { nome: 'Admin', email: 'admin@exemplo.test', senha };
  await cadastrarUsuario(bancoLocal(db), credenciaisAdmin, 'admin');
  const admin = (await requisitar('/login', 200, { method: 'POST', dados: credenciaisAdmin })).token;
  const criado = await requisitar('/produtos', 201, { method: 'POST', dados: produto, token: admin });
  const rota = `/produtos/${criado.id}`;
  assert.deepEqual(await requisitar(rota, 200), criado);
  const atualizado = await requisitar(rota, 200, { method: 'PUT', dados: { ...produto, preco: 20, ativo: false }, token: admin });
  assert.equal(atualizado.preco, 20);
  assert.equal(atualizado.ativo, false);
  await requisitar(rota, 204, { method: 'DELETE', token: admin });
  await requisitar(rota, 404);

  const spec = await requisitar('/openapi.json', 200);
  assert.equal(spec.components.securitySchemes.bearerAuth.scheme, 'bearer');
  assert(spec.paths['/produtos/{id}'].put.security.length);
  await requisitar(`/usuarios/${usuario.id}`, 204, { method: 'DELETE', token: admin });
  await requisitar('/perfil', 401, { token: comum });
});
