import { bancoLocal, bancoNaNuvem } from './armazenamento.js';
import { abrirBanco } from './banco.js';
import { cadastrarUsuario } from './usuarios.js';

const [nome, email, idade] = process.argv.slice(2);
const remoto = Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
const db = remoto ? null : abrirBanco(process.env.DB_PATH);
const banco = db ? bancoLocal(db) : bancoNaNuvem();
try {
  const admin = await cadastrarUsuario(banco, {
    nome,
    email,
    idade: idade === undefined ? undefined : Number(idade),
    senha: process.env.ADMIN_PASSWORD
  }, 'admin');
  console.log(`Administrador criado. ID ${admin.id}.`);
} catch (erro) {
  console.error(erro.message);
  for (const detalhe of erro.detalhes ?? []) {
    console.error(`- ${detalhe.field}: ${detalhe.message}`);
  }
  process.exitCode = 1;
} finally {
  db?.close();
}
