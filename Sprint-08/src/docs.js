import { Router, static as arquivos } from 'express';
import swagger from 'swagger-ui-dist';
import { openapi } from './openapi.js';

export function rotasDocumentacao() {
  const router = Router();

  router.get('/openapi.json', (req, res) => res.json(openapi));
  router.use('/api-docs/arquivos', arquivos(swagger.getAbsoluteFSPath(), { index: false }));
  router.get('/api-docs', (req, res) => {
    res.type('html').send(`<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>API da papelaria</title>
  <link rel="stylesheet" href="/api-docs/arquivos/swagger-ui.css">
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="/api-docs/arquivos/swagger-ui-bundle.js"></script>
  <script>
    SwaggerUIBundle({
      url: '/openapi.json',
      dom_id: '#swagger-ui',
      validatorUrl: null,
      persistAuthorization: false
    });
  </script>
</body>
</html>`);
  });

  return router;
}
