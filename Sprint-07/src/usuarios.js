import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { ErroApi, UsuarioJaExisteError } from './erros.js';
import { validar } from './validacao.js';

const custoHash = 12;
const hashDeTeste = bcrypt.hashSync(randomBytes(32).toString('hex'), custoHash);
const email = z.string({ error: 'Informe o e-mail.' }).trim().toLowerCase()
  .pipe(z.email('O formato do e-mail está incorreto.'));

const senhaEntrada = z.string({ error: 'Informe a senha.' })
  .max(72)
  .refine(senha => !bcrypt.truncates(senha), 'A senha deve ter até 72 bytes.');

export const dadosRegistro = z.object({
  nome: z.string({ error: 'Informe o nome.' }).trim().min(1, 'Informe o nome.').max(120),
  email,
  idade: z.int().positive().optional(),
  senha: senhaEntrada.refine(senha => senha.length >= 8, 'Use pelo menos 8 caracteres.')
});

const dadosLogin = z.object({ email, senha: senhaEntrada.min(1, 'Informe a senha.') });
const idUsuario = z.string().regex(/^\d+$/).transform(Number).pipe(z.int().positive());

export async function cadastrarUsuario(db, dados, perfil = 'comum') {
  const { nome, email, idade, senha } = validar(dadosRegistro, dados);
  const senhaHash = await bcrypt.hash(senha, custoHash);
  const usuario = db.prepare(`
    INSERT INTO usuarios (nome, email, idade, senha_hash, perfil) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT (email) DO NOTHING
    RETURNING id, nome, email, idade, perfil
  `).get(nome, email, idade ?? null, senhaHash, perfil);

  if (!usuario) throw new UsuarioJaExisteError();
  return usuario;
}

export function rotasUsuarios(db, { gerarToken, autenticar, exigirAdmin }) {
  const router = Router();
  const buscarLogin = db.prepare('SELECT id, perfil, senha_hash FROM usuarios WHERE email = ?');
  const excluirUsuario = db.prepare('DELETE FROM usuarios WHERE id = ?');

  router.post(['/register', '/usuarios'], async (req, res) => {
    const usuario = await cadastrarUsuario(db, req.body);
    res.status(201).json(usuario);
  });

  router.post('/login', async (req, res) => {
    const { email, senha } = validar(dadosLogin, req.body);
    const usuario = buscarLogin.get(email);
    const confere = await bcrypt.compare(senha, usuario?.senha_hash ?? hashDeTeste);
    if (!usuario?.senha_hash || !confere) {
      throw new ErroApi(401, 'INVALID_CREDENTIALS', 'E-mail ou senha incorretos.');
    }
    const token = await gerarToken(usuario);
    res.set('Cache-Control', 'no-store').json({ token, tokenType: 'Bearer', expiresIn: 3600 });
  });

  router.get('/perfil', autenticar, (req, res) => {
    res.set('Cache-Control', 'no-store').json(req.usuario);
  });

  router.delete('/usuarios/:id', autenticar, exigirAdmin, (req, res) => {
    const { id } = validar(z.object({ id: idUsuario }), req.params);
    if (!excluirUsuario.run(id).changes) {
      throw new ErroApi(404, 'USER_NOT_FOUND', 'Usuário não encontrado.');
    }
    res.status(204).end();
  });

  return router;
}
