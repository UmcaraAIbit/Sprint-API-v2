import { criarApp } from './app.js';
import { abrirBanco } from './banco.js';

const porta = Number(process.env.PORT ?? 3000);
const app = criarApp(abrirBanco(process.env.DB_PATH), process.env.JWT_SECRET);

app.listen(porta, '127.0.0.1', () => {
  console.log(`API em http://127.0.0.1:${porta}`);
});
