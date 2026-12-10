import { DatabaseSync } from 'node:sqlite';

export function abrirBanco(arquivo = 'usuarios.sqlite') {
  const db = new DatabaseSync(arquivo, { timeout: 5000 });
  db.exec(`
    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY,
      nome TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      idade INTEGER NOT NULL CHECK (idade > 0)
    ) STRICT
  `);
  return db;
}
