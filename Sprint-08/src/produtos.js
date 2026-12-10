import { Router } from 'express';
import { z } from 'zod';
import { ErroApi } from './erros.js';
import { idDaRota, validar } from './validacao.js';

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

const campos = 'id, nome, categoria, preco_centavos / 100.0 AS preco, ativo';
const dadosProduto = z.object({
  nome: z.string().trim().min(1).max(120),
  categoria: z.string().trim().toLowerCase().min(1).max(60),
  preco: z.number().min(0).max(999999999.99)
    .refine(preco => /^\d+(?:\.\d{1,2})?$/.test(String(preco)), 'Use até duas casas decimais.'),
  ativo: z.boolean()
});

function produtoEncontrado(produto) {
  if (!produto) throw new ErroApi(404, 'PRODUCT_NOT_FOUND', 'Produto não encontrado.');
  return { ...produto, ativo: Boolean(produto.ativo) };
}

export function rotasProdutos(banco, { autenticar, exigirAdmin }) {
  const router = Router();

  router.get('/', async (req, res) => {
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
    const { total, totalPages, data } = await banco.ler(db => {
      const { total } = db.prepare(`SELECT count(*) AS total FROM produtos ${where}`).get(...valores);
      const totalPages = Math.ceil(total / limit);
      const data = page <= totalPages
        ? db.prepare(`
            SELECT ${campos} FROM produtos ${where}
            ORDER BY ${colunas[sort]} ${order}, id ASC
            LIMIT ? OFFSET ?
          `).all(...valores, limit, (page - 1) * limit).map(produtoEncontrado)
        : [];
      return { total, totalPages, data };
    });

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

  router.get('/:id', async (req, res) => {
    const { id } = validar(idDaRota, req.params);
    const produto = await banco.ler(db => db.prepare(`SELECT ${campos} FROM produtos WHERE id = ?`).get(id));
    res.json(produtoEncontrado(produto));
  });

  router.post('/', autenticar, exigirAdmin, async (req, res) => {
    const { nome, categoria, preco, ativo } = validar(dadosProduto, req.body);
    const produto = await banco.gravar(db => db.prepare(`
      INSERT INTO produtos (nome, categoria, preco_centavos, ativo) VALUES (?, ?, ?, ?)
      RETURNING ${campos}
    `).get(nome, categoria, Math.round(preco * 100), Number(ativo)));
    res.location(`/produtos/${produto.id}`).status(201).json(produtoEncontrado(produto));
  });

  router.put('/:id', autenticar, exigirAdmin, async (req, res) => {
    const { id } = validar(idDaRota, req.params);
    const { nome, categoria, preco, ativo } = validar(dadosProduto, req.body);
    const produto = await banco.gravar(db => produtoEncontrado(db.prepare(`
      UPDATE produtos SET nome = ?, categoria = ?, preco_centavos = ?, ativo = ? WHERE id = ?
      RETURNING ${campos}
    `).get(nome, categoria, Math.round(preco * 100), Number(ativo), id)));
    res.json(produto);
  });

  router.delete('/:id', autenticar, exigirAdmin, async (req, res) => {
    const { id } = validar(idDaRota, req.params);
    await banco.gravar(db => {
      const { changes } = db.prepare('DELETE FROM produtos WHERE id = ?').run(id);
      if (changes === 0) throw new ErroApi(404, 'PRODUCT_NOT_FOUND', 'Produto não encontrado.');
    });
    res.status(204).end();
  });

  return router;
}
