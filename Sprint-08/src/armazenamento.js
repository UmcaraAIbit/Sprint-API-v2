import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BlobNotFoundError, BlobPreconditionFailedError, get, head, put } from '@vercel/blob';
import { abrirBanco } from './banco.js';
import { ErroApi } from './erros.js';

const caminhoBanco = 'papelaria.sqlite';
const acesso = { access: 'private' };

export function bancoLocal(db) {
  return { ler: acao => acao(db), gravar: acao => acao(db) };
}

export function bancoNaNuvem() {
  const baixar = () => get(caminhoBanco, { ...acesso, useCache: false });

  async function versaoAtual() {
    try {
      return (await head(caminhoBanco)).etag;
    } catch (erro) {
      if (erro instanceof BlobNotFoundError) return null;
      throw erro;
    }
  }

  async function usarBanco(snapshot, acao, gravar, versao = null) {
    const pasta = await mkdtemp(join(tmpdir(), 'papelaria-'));
    const arquivo = join(pasta, caminhoBanco);
    let db;

    try {
      if (snapshot) {
        await writeFile(arquivo, Buffer.from(await new Response(snapshot.stream).arrayBuffer()), { mode: 0o600 });
      }
      db = abrirBanco(arquivo);
      const resultado = acao(db);
      db.close();
      if (gravar) {
        await put(caminhoBanco, await readFile(arquivo), {
          ...acesso,
          contentType: 'application/octet-stream',
          addRandomSuffix: false,
          allowOverwrite: Boolean(versao),
          ...(versao ? { ifMatch: versao } : {})
        });
      }
      return resultado;
    } finally {
      if (db?.isOpen) db.close();
      await rm(pasta, { recursive: true, force: true });
    }
  }

  return {
    async ler(acao) {
      return usarBanco(await baixar(), acao, false);
    },
    async gravar(acao) {
      for (let tentativa = 0; tentativa < 5; tentativa += 1) {
        // O ETag do download pode ser fraco. Use a versão forte antes de ler o arquivo.
        const versao = await versaoAtual();
        const snapshot = await baixar();
        if (Boolean(versao) !== Boolean(snapshot)) {
          await snapshot?.stream.cancel();
          continue;
        }
        try {
          return await usarBanco(snapshot, acao, true, versao);
        } catch (erro) {
          const concorrencia = erro instanceof BlobPreconditionFailedError
            || (!versao && erro.message.includes('already exists'));
          if (!concorrencia) throw erro;
        }
      }
      throw new ErroApi(503, 'DATABASE_BUSY', 'Banco ocupado. Tente novamente.');
    }
  };
}
