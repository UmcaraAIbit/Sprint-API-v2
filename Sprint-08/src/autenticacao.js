import { SignJWT, jwtVerify, errors } from 'jose';
import { ErroApi } from './erros.js';

const emissor = 'api-papelaria';
const publico = 'api-papelaria-usuarios';

export function criarAutenticacao(banco, segredo) {
  if (typeof segredo !== 'string' || !/^[a-f0-9]{64}$/i.test(segredo)) {
    throw new Error('Defina JWT_SECRET com 32 bytes em hexadecimal no arquivo .env.');
  }

  const chave = Buffer.from(segredo, 'hex');
  const buscarUsuario = id => banco.ler(db => db.prepare(`
    SELECT id, nome, email, idade, perfil FROM usuarios
    WHERE id = ? AND senha_hash IS NOT NULL
  `).get(id));

  function gerarToken(usuario) {
    return new SignJWT({ perfil: usuario.perfil })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject(String(usuario.id))
      .setIssuer(emissor)
      .setAudience(publico)
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(chave);
  }

  async function autenticar(req, res, next) {
    const [, token] = /^Bearer ([^\s,]+)$/i.exec(req.get('Authorization') ?? '') ?? [];
    const naoAutorizado = () => {
      res.set('WWW-Authenticate', 'Bearer');
      return new ErroApi(401, 'UNAUTHORIZED', 'Envie um token válido e dentro do prazo.');
    };
    if (!token) throw naoAutorizado();

    let payload;
    try {
      ({ payload } = await jwtVerify(token, chave, {
        algorithms: ['HS256'],
        issuer: emissor,
        audience: publico,
        typ: 'JWT',
        requiredClaims: ['sub', 'iat', 'exp', 'perfil'],
        maxTokenAge: '1h'
      }));
    } catch (erro) {
      if (erro instanceof errors.JOSEError) throw naoAutorizado();
      throw erro;
    }

    const id = Number(payload.sub);
    if (!Number.isSafeInteger(id) || id < 1 || String(id) !== payload.sub) throw naoAutorizado();

    req.usuario = await buscarUsuario(id);
    if (!req.usuario) throw naoAutorizado();
    next();
  }

  function exigirAdmin(req, res, next) {
    if (req.usuario.perfil !== 'admin') {
      throw new ErroApi(403, 'FORBIDDEN', 'A rota exige perfil de administrador.');
    }
    next();
  }

  return { gerarToken, autenticar, exigirAdmin };
}
