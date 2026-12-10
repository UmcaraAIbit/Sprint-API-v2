import { Router } from 'express';
import { z } from 'zod';
import { validar } from './validacao.js';

const colunas = { id: 'id', nome: 'nome', preco: 'preco_centavos' };
const inteiro = z.string().regex(/^\d+$/, 'Informe um inteiro positivo.');
const precoEmCentavos = z.string()
  .regex(/^\d+(?:\.\d{1,2})?$/, 'Use um valor positivo ou zero, com até duas casas decimais.')
  .transform(valor => {
    const [reais, centavos = ''] = valor.split('.');
    return Number(reais + centavos.padEnd(2, '0'));
  })
  .pipe(z.int().nonnegative());

const consulta = z.object({
  page: inteiro.transform(Number).pipe(z.int().positive()).default(1),
  limit: inteiro.transform(valor => Math.min(Number(valor), 100)).pipe(z.int().positive()).default(10),
  sort: z.enum(['id', 'nome', 'preco']).default('id'),
  order: z.enum(['asc', 'desc']).default('asc'),
  categoria: z.string().trim().min(1).toLowerCase().optional(),
  ativo: z.enum(['true', 'false']).transform(valor => Number(valor === 'true')).optional(),
  minPrice: precoEmCentavos.optional(),
  maxPrice: precoEmCentavos.optional()
}).refine(
  ({ minPrice, maxPrice }) => minPrice === undefined || maxPrice === undefined || minPrice <= maxPrice,
  { path: ['maxPrice'], message: 'O preço máximo deve ser igual ou maior que o mínimo.' }
);

export function rotasProdutos(db) {
  const router = Router();

  router.get('/', (req, res) => {
    const query = req.query;
    const { page, limit, sort, order, categoria, ativo, minPrice, maxPrice } = validar(consulta, query);
    const filtros = [
      ['categoria = ?', categoria],
      ['ativo = ?', ativo],
      ['preco_centavos >= ?', minPrice],
      ['preco_centavos <= ?', maxPrice]
    ].filter(([, valor]) => valor !== undefined);
    const where = filtros.length ? `WHERE ${filtros.map(([condicao]) => condicao).join(' AND ')}` : '';
    const valores = filtros.map(([, valor]) => valor);
    const { total } = db.prepare(`SELECT count(*) AS total FROM produtos ${where}`).get(...valores);
    const totalPages = Math.ceil(total / limit);

    const data = page <= totalPages
      ? db.prepare(`
          SELECT id, nome, categoria, preco_centavos / 100.0 AS preco, ativo
          FROM produtos ${where}
          ORDER BY ${colunas[sort]} ${order}, id ASC
          LIMIT ? OFFSET ?
        `).all(...valores, limit, (page - 1) * limit)
        .map(produto => ({ ...produto, ativo: Boolean(produto.ativo) }))
      : [];

    function link(pagina) {
      const params = new URLSearchParams({ page: String(pagina), limit: String(limit) });
      for (const chave of ['sort', 'order', 'categoria', 'ativo', 'minPrice', 'maxPrice']) {
        if (query[chave] !== undefined) params.set(chave, query[chave]);
      }
      return `/produtos?${params}`;
    }

    res.json({
      data,
      meta: {
        totalItems: total,
        itemsPerPage: limit,
        currentPage: page,
        totalPages,
        next: page < totalPages ? link(page + 1) : null,
        prev: page > 1 && totalPages > 0 ? link(Math.min(page - 1, totalPages)) : null,
        first: totalPages > 0 ? link(1) : null,
        last: totalPages > 0 ? link(totalPages) : null
      }
    });
  });

  return router;
}
