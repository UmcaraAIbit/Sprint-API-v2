import { ErroApi } from './erros.js';

export function validar(schema, entrada) {
  const resultado = schema.safeParse(entrada);
  if (resultado.success) return resultado.data;

  const detalhes = resultado.error.issues.map(problema => ({
    field: problema.path.join('.') || 'body',
    message: problema.message
  }));
  throw new ErroApi(400, 'VALIDATION_ERROR', 'Os dados fornecidos são inválidos.', detalhes);
}
