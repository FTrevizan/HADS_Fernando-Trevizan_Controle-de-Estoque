// ============================================================
// Configuração da conexão com o banco PostgreSQL.
// Todos os outros arquivos importam o "pool" daqui.
// ============================================================

import pg from 'pg';           // Driver do PostgreSQL para Node.js
import 'dotenv/config';        // Carrega as variáveis do arquivo .env

// 1082 é o código do tipo DATE no PostgreSQL.
// Por padrão o driver converte DATE em objeto Date do JavaScript, o que pode
// mudar o dia por causa do fuso horário (ex.: 2026-12-01 virar 2026-11-30).
// Aqui a data é mantida como texto "AAAA-MM-DD", do jeito que está no banco.
pg.types.setTypeParser(1082, (valor) => valor);

// Pool = conjunto de conexões reaproveitáveis com o banco.
// Em vez de abrir uma conexão nova a cada consulta, o pool reutiliza as existentes.
// Os dados de acesso vêm do .env, para não ficarem escritos no código.
export const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 5432, // 5432 = porta padrão do PostgreSQL
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});