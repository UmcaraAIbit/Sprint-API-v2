export class ErroApi extends Error {
  constructor(status, codigo, mensagem, detalhes = []) {
    super(mensagem);
    this.status = status;
    this.codigo = codigo;
    this.detalhes = detalhes;
  }
}

export class UsuarioJaExisteError extends ErroApi {
  constructor() {
    super(409, 'USER_ALREADY_EXISTS', 'Já existe um usuário com esse e-mail.');
  }
}

export function tratarErros(erro, req, res, next) {
  if (res.headersSent) return next(erro);

  if (erro.type === 'entity.parse.failed') {
    erro = new ErroApi(400, 'INVALID_JSON', 'O corpo da requisição contém JSON inválido.');
  } else if (erro.status === 413) {
    erro = new ErroApi(413, 'PAYLOAD_TOO_LARGE', 'O corpo da requisição é muito grande.');
  } else if (erro.status === 415) {
    erro = new ErroApi(415, 'UNSUPPORTED_MEDIA_TYPE', 'O formato do corpo não é aceito.');
  }

  if (!(erro instanceof ErroApi)) {
    console.error('Erro interno na API:', erro);
    erro = new ErroApi(500, 'INTERNAL_SERVER_ERROR', 'Erro interno no servidor.');
  }

  res.status(erro.status).json({
    status: erro.status,
    error: erro.codigo,
    message: erro.message,
    details: erro.detalhes,
    timestamp: new Date().toISOString()
  });
}
