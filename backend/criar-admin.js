// ============================================================
// Script para criar o PRIMEIRO usuário administrador.
// É rodado uma vez pelo terminal (não é uma rota da API),
// porque sem nenhum admin ninguém conseguiria entrar no sistema.
// Uso: node criar-admin.js <matricula> "<nome>" "<setor>" <login> <senha>
// ============================================================

import 'dotenv/config';            // Carrega as variáveis do arquivo .env (dados do banco)
import bcrypt from 'bcryptjs';     // Para criptografar a senha
import { pool } from './db.js';

// Pega os argumentos digitados no terminal depois de "node criar-admin.js"
const [matricula, nome, setor, login, senha] = process.argv.slice(2);

// Se faltar algum argumento, mostra o exemplo de uso e encerra
if (!matricula || !nome || !setor || !login || !senha) {
  console.log(' node criar-admin.js <199366> "<Fernando T. Trevizan>" "<TI>" <admin> <masterkey>');
  process.exit(1);
}

try {
  // Salva a senha criptografada (hash), nunca em texto puro
  const hash = await bcrypt.hash(senha, 10);

  // Cria o funcionário já com perfil ADMINISTRADOR
  const resultado = await pool.query(
    `INSERT INTO funcionario (matricula, nome, setor, login, senha_hash, perfil)
     VALUES ($1, $2, $3, $4, $5, 'ADMINISTRADOR')
     RETURNING id_funcionario`,
    [matricula, nome, setor, login, hash]
  );
  console.log(`Administrador criado! id ${resultado.rows[0].id_funcionario}, login: ${login}`);
} catch (erro) {
  console.error('Erro:', erro.message);
} finally {
  // Fecha a conexão com o banco para o script terminar
  await pool.end();
}