# Evidências dos testes

Executei a [coleção do Postman](postman.json) no Newman contra a API publicada na Vercel. Foram 8 requisições e 16 verificações, todas passaram. O JWT foi ocultado na imagem.

![Cadastro, login e consulta do perfil com respostas 201 e 200](evidencias/fluxos-de-sucesso.png)

![Respostas 400, 401, 403 e 404 em JSON](evidencias/erros-esperados.png)

O teste local com `npm test` também confirma a criação, a consulta, a atualização e a exclusão de um produto com o perfil correto.
