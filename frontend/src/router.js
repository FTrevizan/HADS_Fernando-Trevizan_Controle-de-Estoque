// ============================================================
// router.js: define as ROTAS do front-end
// (qual tela aparece para cada URL) e protege as páginas
// conforme login e perfil do usuário.
// ============================================================

import { createRouter, createWebHistory } from 'vue-router';

// Importa todas as telas do sistema
import Login from './views/Login.vue';
import Home from './views/Home.vue';
import Solicitar from './views/Solicitar.vue';
import Solicitacoes from './views/Solicitacoes.vue';
import EntregasEpi from './views/EntregasEpi.vue';
import Relatorios from './views/Relatorios.vue';
import Funcionarios from './views/Funcionarios.vue';
import FuncionarioForm from './views/FuncionarioForm.vue';
import Grupos from './views/Grupos.vue';
import GrupoForm from './views/GrupoForm.vue';
import Produtos from './views/Produtos.vue';
import ProdutoForm from './views/ProdutoForm.vue';
import Movimentacoes from './views/Movimentacoes.vue';
import MovimentacaoForm from './views/MovimentacaoForm.vue';

// Regras de acesso reaproveitadas nas rotas ("meta"):
// gestao   -> precisa estar logado e ser ADMINISTRADOR ou ALMOXARIFADO
// consulta -> precisa estar logado e ser de um dos três perfis (inclui COMPRAS)
const gestao = { requerLogin: true, perfis: ['ADMINISTRADOR', 'ALMOXARIFADO'] };
const consulta = { requerLogin: true, perfis: ['ADMINISTRADOR', 'ALMOXARIFADO', 'COMPRAS'] };

const router = createRouter({
  // createWebHistory: URLs "limpas", sem # (ex.: /produtos em vez de /#/produtos)
  history: createWebHistory(),
  routes: [
    // Rotas públicas (sem login): tela de login e página de pedido do funcionário
    { path: '/login', name: 'login', component: Login },
    { path: '/solicitar', name: 'solicitar', component: Solicitar },
    // Tela inicial: qualquer usuário logado
    { path: '/', name: 'home', component: Home, meta: { requerLogin: true } },

    { path: '/solicitacoes', name: 'solicitacoes', component: Solicitacoes, meta: gestao },
    { path: '/epis', name: 'epis', component: EntregasEpi, meta: gestao },
    { path: '/relatorios', name: 'relatorios', component: Relatorios, meta: consulta },

    // Cadastros: a mesma tela de formulário serve para "novo" e "editar" (:id = id na URL)
    { path: '/funcionarios', name: 'funcionarios', component: Funcionarios, meta: gestao },
    { path: '/funcionarios/novo', name: 'funcionario-novo', component: FuncionarioForm, meta: gestao },
    { path: '/funcionarios/:id', name: 'funcionario-editar', component: FuncionarioForm, meta: gestao },

    { path: '/grupos', name: 'grupos', component: Grupos, meta: gestao },
    { path: '/grupos/novo', name: 'grupo-novo', component: GrupoForm, meta: gestao },
    { path: '/grupos/:id', name: 'grupo-editar', component: GrupoForm, meta: gestao },

    { path: '/produtos', name: 'produtos', component: Produtos, meta: gestao },
    { path: '/produtos/novo', name: 'produto-novo', component: ProdutoForm, meta: gestao },
    { path: '/produtos/:id', name: 'produto-editar', component: ProdutoForm, meta: gestao },

    // Movimentações: só registro novo (não existe edição, para manter o histórico confiável)
    { path: '/movimentacoes', name: 'movimentacoes', component: Movimentacoes, meta: gestao },
    { path: '/movimentacoes/novo', name: 'movimentacao-nova', component: MovimentacaoForm, meta: gestao },
  ],
});

// GUARDA DE ROTAS: roda antes de abrir qualquer página
router.beforeEach((to) => {
  const logado = !!localStorage.getItem('token');

  // Página exige login e não está logado -> manda para o login
  if (to.meta.requerLogin && !logado) return { name: 'login' };
  // Já está logado e tentou abrir o login -> manda para a tela inicial
  if (to.name === 'login' && logado) return { name: 'home' };

  // Página restrita a certos perfis e o usuário não tem permissão -> volta para o início
  if (to.meta.perfis) {
    const usuario = JSON.parse(localStorage.getItem('usuario') || '{}');
    if (!to.meta.perfis.includes(usuario.perfil)) return { name: 'home' };
  }
});

export default router;