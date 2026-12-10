import express from 'express';
import { ErroApi, tratarErros } from './erros.js';
import { rotasUsuarios } from './usuarios.js';

export function criarApp(db) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb', strict: false }));
  app.use('/usuarios', rotasUsuarios(db));

  app.use((req, res, next) => {
    next(new ErroApi(404, 'NOT_FOUND', 'Rota não encontrada.'));
  });

  app.use(tratarErros);
  return app;
}
