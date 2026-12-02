// ============================================================
// api.js: configuração do Axios (biblioteca que faz as
// requisições HTTP para o back-end).
// Todas as telas importam este "api" em vez de usar o axios direto,
// assim o token e o tratamento de sessão expirada ficam num lugar só.
// ============================================================

import axios from 'axios';

// Cria uma instância do Axios com configurações padrão:
// baseURL '/api' -> api.get('/produtos') vira uma chamada para '/api/produtos'
const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json'
  }
});

// INTERCEPTOR DE REQUISIÇÃO: roda ANTES de toda chamada à API.
// Se o usuário estiver logado, coloca o token JWT no cabeçalho Authorization.
// É esse token que o middleware "autenticar" do back-end confere.
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');

    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
  },
  (erro) => Promise.reject(erro)
);

// INTERCEPTOR DE RESPOSTA: roda DEPOIS de toda resposta da API.
api.interceptors.response.use(
  // Resposta de sucesso: só repassa
  (response) => response,

  // Resposta de erro:
  (erro) => {
    const url = erro.config?.url || '';
    const emLogin = url.includes('/auth/login');

    // 401 = token inválido ou expirado (ex.: passou das 8h de sessão).
    // Apaga os dados salvos e manda o usuário de volta para o login.
    // Na própria tela de login isso não acontece, porque lá o 401
    // significa só "senha errada", e a mensagem deve aparecer na tela.
    if (erro.response?.status === 401 && !emLogin) {
      localStorage.removeItem('token');
      localStorage.removeItem('usuario');
      window.location.href = '/login';
    }

    // Repassa o erro para a tela tratar (mostrar a mensagem, por exemplo)
    return Promise.reject(erro);
  }
);

export default api;