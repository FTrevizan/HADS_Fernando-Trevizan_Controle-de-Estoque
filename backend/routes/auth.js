// ============================================================
// Rotas de autenticação (login e dados do usuário logado)
// ============================================================

import { Router } from 'express';          // Router do Express para agrupar as rotas deste módulo
import bcrypt from 'bcryptjs';             // Biblioteca para comparar a senha digitada com o hash salvo no banco
import jwt from 'jsonwebtoken';            // Biblioteca para gerar o token JWT de sessão
import { pool } from '../db.js';           // Pool de conexões com o banco PostgreSQL
import { autenticar } from '../middleware/auth.js'; // Middleware que valida o token JWT nas rotas protegidas

const router = Router();


// ------------------------------------------------------------
// POST /login
// Recebe login e senha, valida no banco e devolve um token JWT
// junto com os dados básicos do usuário.
// ------------------------------------------------------------
router.post('/login', async (req, res) => {
  // Pega login e senha do corpo da requisição.
  // O "|| {}" evita erro caso o body venha vazio/undefined.
  const { login, senha } = req.body || {};

  // Validação básica: os dois campos são obrigatórios
  if (!login || !senha) {
    return res.status(400).json({ erro: 'Informe login e senha.' }); // 400 = requisição inválida
  }

  try {
    // Busca o funcionário pelo login.
    // Usa parâmetro ($1) em vez de concatenar texto, o que protege contra SQL Injection.
    const { rows } = await pool.query(
      `SELECT id_funcionario, nome, setor, perfil, senha_hash, ativo
         FROM funcionario
        WHERE login = $1`,
      [login]
    );
    const func = rows[0]; // Primeiro resultado (ou undefined se o login não existir)

    // Verifica a senha:
    // - o funcionário precisa existir
    // - precisa ter um hash de senha cadastrado
    // - o bcrypt compara a senha digitada com o hash salvo
    const senhaOk = func && func.senha_hash &&
      (await bcrypt.compare(senha, func.senha_hash));

    // Se o login não existir OU a senha estiver errada, retorna a MESMA mensagem.
    // Assim, quem está tentando invadir não descobre quais logins existem no sistema.
    if (!senhaOk) {
      return res.status(401).json({ erro: 'Login ou senha inválidos.' }); // 401 = não autenticado
    }

    // Senha correta, mas o usuário foi desativado: bloqueia o acesso
    if (!func.ativo) {
      return res.status(403).json({ erro: 'Usuário desativado.' }); // 403 = acesso proibido
    }

    // Monta o objeto com os dados que vão dentro do token e voltam para o front-end.
    // Importante: o hash da senha NÃO entra aqui.
    const usuario = {
      id: func.id_funcionario,
      nome: func.nome,
      setor: func.setor,
      perfil: func.perfil, // Usado para controlar permissões (ex.: admin, comum)
    };

    // Gera o token JWT assinado com a chave secreta do .env.
    // O token expira no tempo definido em JWT_EXPIRES ou, se não houver, em 8 horas.
    const token = jwt.sign(usuario, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES || '8h',
    });

    // Devolve o token e os dados do usuário para o front-end
    res.json({ token, usuario });
  } catch (erro) {
    // Qualquer erro inesperado (ex.: falha no banco) cai aqui
    console.error(erro); // Registra o erro no console do servidor
    res.status(500).json({ erro: 'Erro interno ao fazer login.' }); // 500 = erro no servidor
  }
});


// ------------------------------------------------------------
// GET /me
// Rota protegida: só funciona com um token válido.
// Retorna os dados do usuário que está logado.
// ------------------------------------------------------------
router.get('/me', autenticar, (req, res) => {
  // O middleware "autenticar" valida o token e coloca os dados dele em req.usuario
  const { id, nome, setor, perfil } = req.usuario;
  res.json({ id, nome, setor, perfil });
});

// Exporta as rotas para serem registradas no app principal (ex.: app.use('/auth', router))
export default router;