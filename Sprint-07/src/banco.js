import { DatabaseSync } from 'node:sqlite';

export function abrirBanco(arquivo = 'usuarios.sqlite') {
  const db = new DatabaseSync(arquivo, { timeout: 5000 });

  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS usuarios (
        id INTEGER PRIMARY KEY,
        nome TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        idade INTEGER NOT NULL CHECK (idade > 0)
      ) STRICT;

      CREATE TABLE IF NOT EXISTS produtos (
        id INTEGER PRIMARY KEY,
        nome TEXT NOT NULL,
        categoria TEXT NOT NULL,
        preco_centavos INTEGER NOT NULL CHECK (preco_centavos >= 0),
        ativo INTEGER NOT NULL CHECK (ativo IN (0, 1))
      ) STRICT;
    `);

    const versao = db.prepare('PRAGMA user_version').get().user_version;
    if (versao === 0) {
      db.exec(`
        INSERT INTO produtos (id, nome, categoria, preco_centavos, ativo) VALUES
          (1, 'Caderno pautado', 'papelaria', 1990, 1),
          (2, 'Caneta azul', 'papelaria', 350, 1),
          (3, 'Fone Bluetooth', 'eletronicos', 14990, 1),
          (4, 'Teclado USB', 'eletronicos', 10000, 1),
          (5, 'Monitor', 'eletronicos', 50000, 1),
          (6, 'Caixa de som', 'eletronicos', 21990, 1),
          (7, 'Webcam', 'eletronicos', 21990, 1),
          (8, 'Mouse', 'eletronicos', 7990, 1),
          (9, 'Hub USB', 'eletronicos', 12990, 0),
          (10, 'Suporte de monitor', 'organizacao', 11990, 1),
          (11, 'Organizador de mesa', 'organizacao', 3490, 1),
          (12, 'Pasta sanfonada', 'organizacao', 2990, 1),
          (13, 'Estojo', 'papelaria', 2990, 1),
          (14, 'Régua de 30 cm', 'papelaria', 500, 1),
          (15, 'Marcador de texto', 'papelaria', 750, 1),
          (16, 'Bloco adesivo', 'papelaria', 990, 0),
          (17, 'Cabo HDMI', 'eletronicos', 4490, 1),
          (18, 'Caixa de arquivo', 'organizacao', 1890, 1)
        ON CONFLICT (id) DO NOTHING;
      `);
    }

    if (versao < 2) {
      db.exec(`
        CREATE TABLE usuarios_v7 (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          nome TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          idade INTEGER CHECK (idade > 0),
          senha_hash TEXT,
          perfil TEXT NOT NULL DEFAULT 'comum' CHECK (perfil IN ('comum', 'admin'))
        ) STRICT;

        INSERT INTO usuarios_v7 (id, nome, email, idade)
        SELECT id, nome, email, idade FROM usuarios;

        DROP TABLE usuarios;
        ALTER TABLE usuarios_v7 RENAME TO usuarios;
        PRAGMA user_version = 2;
      `);
    }

    db.exec('COMMIT');
    return db;
  } catch (erro) {
    db.exec('ROLLBACK');
    db.close();
    throw erro;
  }
}
