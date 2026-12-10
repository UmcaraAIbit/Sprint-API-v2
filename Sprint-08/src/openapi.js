const schema = nome => ({ $ref: `#/components/schemas/${nome}` });
const json = dados => ({ 'application/json': { schema: dados } });
const resposta = (description, nome) => ({ description, content: json(schema(nome)) });
const erro = description => resposta(description, 'Erro');
const corpo = nome => ({ required: true, content: json(schema(nome)) });
const autenticado = [{ bearerAuth: [] }];
const query = (name, description, schema) => ({ name, in: 'query', description, schema });

const nome = { type: 'string', minLength: 1, maxLength: 120, example: 'Ana' };
const email = { type: 'string', format: 'email', example: 'ana@exemplo.test' };
const idade = { type: 'integer', minimum: 1, example: 21 };
const perfil = { type: 'string', enum: ['comum', 'admin'] };
const id = { type: 'integer', minimum: 1 };
const senha = { type: 'string', format: 'password', writeOnly: true, maxLength: 72 };

const parametroId = [{ name: 'id', in: 'path', required: true, schema: id }];
const falhasAdmin = {
  400: erro('Dados ou ID inválidos'),
  401: erro('Token ausente, inválido ou expirado'),
  403: erro('A rota exige perfil de administrador')
};

const registro = {
  summary: 'Cadastra um usuário com perfil comum',
  requestBody: corpo('Registro'),
  responses: {
    201: resposta('Cadastro criado', 'Usuario'),
    400: erro('Dados inválidos'),
    409: erro('E-mail já cadastrado')
  }
};

export const openapi = {
  openapi: '3.0.3',
  info: { title: 'API da papelaria', version: '1.0.0' },
  paths: {
    '/register': { post: registro },
    '/usuarios': { post: { ...registro, deprecated: true } },
    '/login': {
      post: {
        summary: 'Gera um token JWT válido por uma hora',
        requestBody: corpo('Login'),
        responses: {
          200: resposta('Login efetuado', 'Token'),
          400: erro('Dados inválidos'),
          401: erro('E-mail ou senha incorretos')
        }
      }
    },
    '/perfil': {
      get: {
        summary: 'Consulta o perfil do usuário autenticado',
        security: autenticado,
        responses: {
          200: resposta('Dados do usuário', 'Usuario'),
          401: erro('Token ausente, inválido ou expirado')
        }
      }
    },
    '/usuarios/{id}': {
      delete: {
        summary: 'Exclui um usuário',
        description: 'Disponível para administradores.',
        security: autenticado,
        parameters: [{ name: 'id', in: 'path', required: true, schema: id }],
        responses: {
          204: { description: 'Usuário excluído' },
          400: erro('ID inválido'),
          401: erro('Token ausente, inválido ou expirado'),
          403: erro('A rota exige perfil de administrador'),
          404: erro('Usuário não encontrado')
        }
      }
    },
    '/produtos': {
      get: {
        summary: 'Lista produtos com paginação',
        parameters: [
          query('page', 'Número da página', { ...id, default: 1 }),
          query('limit', 'Itens por página. Valores acima de 100 são limitados a 100.', { ...id, default: 10 }),
          query('sort', 'Campo de ordenação', { type: 'string', enum: ['id', 'nome', 'preco'], default: 'id' }),
          query('order', 'Sentido da ordenação', { type: 'string', enum: ['asc', 'desc'], default: 'asc' }),
          query('categoria', 'Categoria do produto', { type: 'string', example: 'eletronicos' }),
          query('ativo', 'Situação do produto', { type: 'boolean' }),
          query('minPrice', 'Preço mínimo em reais', { type: 'number', minimum: 0 }),
          query('maxPrice', 'Preço máximo em reais', { type: 'number', minimum: 0 })
        ],
        responses: {
          200: resposta('Página do catálogo', 'PaginaProdutos'),
          400: erro('Parâmetros inválidos')
        }
      },
      post: {
        summary: 'Cria um produto',
        security: autenticado,
        requestBody: corpo('DadosProduto'),
        responses: { 201: resposta('Produto criado', 'Produto'), ...falhasAdmin }
      }
    },
    '/produtos/{id}': {
      parameters: parametroId,
      get: {
        summary: 'Busca um produto pelo ID',
        responses: {
          200: resposta('Produto encontrado', 'Produto'),
          400: erro('ID inválido'),
          404: erro('Produto não encontrado')
        }
      },
      put: {
        summary: 'Atualiza um produto',
        security: autenticado,
        requestBody: corpo('DadosProduto'),
        responses: {
          200: resposta('Produto atualizado', 'Produto'),
          ...falhasAdmin,
          404: erro('Produto não encontrado')
        }
      },
      delete: {
        summary: 'Exclui um produto',
        security: autenticado,
        responses: {
          204: { description: 'Produto excluído' },
          ...falhasAdmin,
          404: erro('Produto não encontrado')
        }
      }
    }
  },
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
    schemas: {
      Registro: {
        type: 'object',
        required: ['nome', 'email', 'senha'],
        properties: { nome, email, idade, senha: { ...senha, minLength: 8 } }
      },
      Login: {
        type: 'object',
        required: ['email', 'senha'],
        properties: { email, senha }
      },
      Usuario: {
        type: 'object',
        properties: { id, nome, email, idade: { ...idade, nullable: true }, perfil }
      },
      Token: {
        type: 'object',
        properties: {
          token: { type: 'string' },
          tokenType: { type: 'string', example: 'Bearer' },
          expiresIn: { type: 'integer', example: 3600 }
        }
      },
      Erro: {
        type: 'object',
        properties: {
          status: { type: 'integer' },
          error: { type: 'string' },
          message: { type: 'string' },
          details: {
            type: 'array',
            items: {
              type: 'object',
              properties: { field: { type: 'string' }, message: { type: 'string' } }
            }
          },
          timestamp: { type: 'string', format: 'date-time' }
        }
      },
      DadosProduto: {
        type: 'object',
        required: ['nome', 'categoria', 'preco', 'ativo'],
        properties: {
          nome,
          categoria: { type: 'string', maxLength: 60, example: 'papelaria' },
          preco: { type: 'number', minimum: 0, maximum: 999999999.99, example: 19.90 },
          ativo: { type: 'boolean', example: true }
        }
      },
      Produto: {
        type: 'object',
        properties: {
          id, nome,
          categoria: { type: 'string' },
          preco: { type: 'number' },
          ativo: { type: 'boolean' }
        }
      },
      PaginaProdutos: {
        type: 'object',
        properties: {
          data: { type: 'array', items: schema('Produto') },
          meta: {
            type: 'object',
            properties: {
              totalItems: { type: 'integer' },
              itemsPerPage: { type: 'integer' },
              currentPage: { type: 'integer' },
              totalPages: { type: 'integer' },
              next: { type: 'string', nullable: true },
              prev: { type: 'string', nullable: true },
              first: { type: 'string', nullable: true },
              last: { type: 'string', nullable: true }
            }
          }
        }
      }
    }
  }
};
