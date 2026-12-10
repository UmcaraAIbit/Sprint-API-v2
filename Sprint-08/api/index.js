import { criarApp } from '../src/app.js';
import { bancoNaNuvem } from '../src/armazenamento.js';

export default criarApp(bancoNaNuvem(), process.env.JWT_SECRET);
