<!-- ============================================================
     Componente do MENU SUPERIOR (barra de navegação).
     Mostra os links conforme o perfil do usuário logado,
     o nome dele e os botões Voltar e Sair.
     ============================================================ -->

<script setup>
import { useRouter, useRoute } from 'vue-router';

const router = useRouter();   // usado para navegar entre páginas
const route = useRoute();     // informações da página atual

// Dados do usuário salvos no navegador no momento do login
const usuario = JSON.parse(localStorage.getItem('usuario') || '{}');

// Define quais links aparecem, conforme o perfil
// (mesmas regras de permissão usadas na API)
const podeGerenciar = ['ADMINISTRADOR', 'ALMOXARIFADO'].includes(usuario.perfil);
const podeRelatorio = ['ADMINISTRADOR', 'ALMOXARIFADO', 'COMPRAS'].includes(usuario.perfil);

// Volta para a página anterior; se não houver (ex.: abriu o link direto), vai para o início
function voltar() {
    if (window.history.state?.back) router.back();
    else router.push({ name: 'home' });
}

// Logout: apaga o token e os dados do usuário e volta para a tela de login
function sair() {
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    router.push({ name: 'login' });
}
</script>

<template>
    <header class="topo">
        <!-- Botão Voltar só aparece fora da página inicial -->
        <button v-if="route.name !== 'home'" class="voltar" @click="voltar">← Voltar</button>

        <strong class="marca">Controle de Estoque</strong>

        <!-- Links do menu: o v-if esconde o que o perfil não pode acessar -->
        <nav>
            <router-link to="/">Início</router-link>
            <router-link v-if="podeGerenciar" to="/solicitacoes">Solicitações</router-link>
            <router-link v-if="podeGerenciar" to="/movimentacoes">Movimentações</router-link>
            <router-link v-if="podeGerenciar" to="/epis">Entregas de EPI</router-link>
            <router-link v-if="podeGerenciar" to="/produtos">Produtos</router-link>
            <router-link v-if="podeGerenciar" to="/grupos">Grupos</router-link>
            <router-link v-if="podeGerenciar" to="/funcionarios">Funcionários</router-link>
            <router-link v-if="podeRelatorio" to="/relatorios">Relatórios</router-link>
            <router-link v-if="podeGerenciar" to="/solicitar">Solicitar produto</router-link>
        </nav>

        <!-- Nome e perfil de quem está logado -->
        <span class="quem">{{ usuario.nome }} · {{ usuario.perfil }}</span>
        <button @click="sair">Sair</button>
    </header>
</template>

<!-- Estilos só deste componente ("scoped" = não afeta o resto do sistema) -->
<style scoped>
/* Barra superior: fundo escuro com linha laranja embaixo */
.topo {
    display: flex;
    align-items: center;
    gap: 20px;
    padding: 12px 24px;
    background: #0b1220;
    color: #fff;
    border-bottom: 2px solid #f59e0b;
}

.marca {
    color: #f59e0b;
    font-size: 1.05rem;
    letter-spacing: 0.02em;
}

nav {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
}

nav a {
    color: #cbd5e1;
    text-decoration: none;
    padding: 7px 14px;
    border-radius: 8px;
    font-size: .95rem;
    transition: background 0.15s, color 0.15s;
}

nav a:hover {
    background: rgba(255, 255, 255, .1);
    color: #fff;
}

/* Destaca em laranja o link da página em que o usuário está */
nav a.router-link-active {
    background: #f59e0b;
    color: #0b1220;
    font-weight: 600;
}

/* margin-left: auto empurra o nome e o botão Sair para a direita */
.quem {
    margin-left: auto;
    font-size: .9rem;
    color: #cbd5e1;
}

button {
    padding: 7px 16px;
    border: 1.5px solid #f59e0b;
    border-radius: 8px;
    background: transparent;
    color: #f59e0b;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.15s, color 0.15s;
}

button:hover {
    background: #f59e0b;
    color: #0b1220;
}

/* Botão Voltar com cor cinza, diferente do Sair */
button.voltar {
    border-color: #475569;
    color: #e5e7eb;
}

button.voltar:hover {
    background: #334155;
    color: #fff;
}
</style>