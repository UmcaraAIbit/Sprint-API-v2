# API da papelaria

## Rotas

| Método e rota | Acesso | Retorno |
| --- | --- | --- |
| `POST /register` | Público | `201` com os dados do usuário comum. |
| `POST /usuarios` | Público | Mesmo cadastro de `/register`, mantido como alias. |
| `POST /login` | Público | `200` com JWT ou `401` para credenciais incorretas. |
| `GET /perfil` | Token válido | `200` com os dados do usuário autenticado. |
| `DELETE /usuarios/{id}` | Token de administrador | `204` ao excluir, `403` para usuário comum ou `404` se o ID não existir. |
| `GET /produtos` | Público | `200` com produtos paginados e metadados. |
| `GET /produtos/{id}` | Público | `200` com o produto ou `404`. |
| `POST /produtos` | Token de administrador | `201` com o produto criado. |
| `PUT /produtos/{id}` | Token de administrador | `200` com o produto atualizado ou `404`. |
| `DELETE /produtos/{id}` | Token de administrador | `204` ao excluir ou `404`. |
| `GET /api-docs` | Público | Swagger UI. |
| `GET /openapi.json` | Público | Especificação OpenAPI. |

As rotas protegidas retornam `401` quando o JWT está ausente, inválido ou expirado. A API consulta o perfil atual no banco antes de liberar uma exclusão.

## Banco de dados

O SQLite guarda `usuarios` e `produtos` no arquivo `usuarios.sqlite`. Cada usuário tem um ID, um e-mail único e o perfil `comum` ou `admin`. O campo `senha_hash` guarda o hash bcrypt e fica fora das respostas. Nas contas anteriores à Semana 7, o campo fica vazio. O catálogo guarda o preço em centavos e retorna o valor em reais.

Em produção, a Vercel guarda o SQLite em um Blob privado. Cada leitura carrega a versão atual e as gravações usam a versão do arquivo para proteger alterações concorrentes.

## Diagrama de casos de uso

```mermaid
flowchart LR
    Visitante([Visitante]) --> Cadastro(Cadastrar usuário)
    Visitante --> Login(Fazer login)
    Visitante --> Catalogo(Consultar catálogo)
    Usuario([Usuário autenticado]) --> Perfil(Consultar próprio perfil)
    Admin([Administrador]) --> Perfil
    Admin --> Excluir(Excluir usuário)
    Admin --> Produtos(Gerenciar produtos)
```

## Diagrama de classes

```mermaid
classDiagram
    class Usuario {
        +int id
        +string nome
        +string email
        +int idade
        -string senha_hash
        +string perfil
    }
    class Produto {
        +int id
        +string nome
        +string categoria
        +int preco_centavos
        +bool ativo
    }
    class TokenJWT {
        +string sub
        +string perfil
        +int exp
    }
    Usuario "1" --> "0..*" TokenJWT : recebe no login
```

## Diagrama de atividade

```mermaid
flowchart TD
    Inicio([Início]) --> Login[Enviar e-mail e senha]
    Login --> Conferir{Senha confere com o hash?}
    Conferir -->|Não| ErroLogin[Responder 401]
    Conferir -->|Sim| Token[Gerar JWT]
    Token --> Pedido[Enviar Bearer token em rota protegida]
    Pedido --> Valido{Token e conta válidos?}
    Valido -->|Não| ErroToken[Responder 401]
    Valido -->|Sim| Restrita{Rota exige administrador?}
    Restrita -->|Não| Perfil[Retornar perfil]
    Restrita -->|Sim| Papel{Usuário é admin?}
    Papel -->|Não| ErroPerfil[Responder 403]
    Papel -->|Sim| Excluir[Executar exclusão]
```
