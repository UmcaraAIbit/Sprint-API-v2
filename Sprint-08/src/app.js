import express from 'express';
import { bancoLocal } from './armazenamento.js';
import { criarAutenticacao } from './autenticacao.js';
import { rotasDocumentacao } from './docs.js';
import { ErroApi, tratarErros } from './erros.js';
import { rotasProdutos } from './produtos.js';
import { rotasUsuarios } from './usuarios.js';

export function criarApp(db, segredo) {
  const app = express();
  const banco = typeof db.prepare === 'function' ? bancoLocal(db) : db;
  const autenticacao = criarAutenticacao(banco, segredo);

  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb', strict: false }));
  app.use('/produtos', rotasProdutos(banco, autenticacao));
  app.use(rotasUsuarios(banco, autenticacao));
  app.use(rotasDocumentacao());

  app.use((req, res, next) => {
    next(new ErroApi(404, 'NOT_FOUND', 'Rota não encontrada.'));
  });

  app.use(tratarErros);
  return app;
}
