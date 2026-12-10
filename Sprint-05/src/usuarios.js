import { Router } from 'express';
import { z } from 'zod';
import { ErroApi, UsuarioJaExisteError } from './erros.js';

const dadosUsuario = z.object({
  nome: z.string({ error: 'Informe o nome.' }).trim().min(1, 'Informe o nome.'),
  email: z.string({ error: 'Informe o e-mail.' }).trim().toLowerCase()
    .pipe(z.email('O formato do e-mail está incorreto.')),
  idade: z.number({ error: 'Informe a idade como número.' })
    .int('A idade precisa ser um número inteiro.')
    .positive('A idade precisa ser maior que zero.')
}, { error: 'Envie um objeto JSON com nome, e-mail e idade.' });

export function rotasUsuarios(db) {
  const router = Router();
  const inserir = db.prepare(`
    INSERT INTO usuarios (nome, email, idade) VALUES (?, ?, ?)
    ON CONFLICT (email) DO NOTHING
    RETURNING id, nome, email, idade
  `);

  router.post('/', (req, res) => {
    const resultado = dadosUsuario.safeParse(req.body);
    if (!resultado.success) {
      const detalhes = resultado.error.issues.map(problema => ({
        field: problema.path.join('.') || 'body',
        message: problema.message
      }));
      throw new ErroApi(400, 'VALIDATION_ERROR', 'Os dados fornecidos são inválidos.', detalhes);
    }

    const { nome, email, idade } = resultado.data;
    const usuario = inserir.get(nome, email, idade);
    if (!usuario) throw new UsuarioJaExisteError();

    res.status(201).json(usuario);
  });

  return router;
}
