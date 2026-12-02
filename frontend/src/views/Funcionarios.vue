<!-- ============================================================
     Tela LISTA DE FUNCIONÁRIOS
     Mostra todos os funcionários com busca, filtro de situação
     e as ações Editar e Desativar/Reativar.
     ============================================================ -->

<script setup>
import { ref, watch, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import api from '../api.js';
import Topo from '../components/Topo.vue';

const route = useRoute();

const funcionarios = ref([]);
const busca = ref('');
const filtro = ref('todos'); // 'todos', 'ativos' ou 'inativos'
const erro = ref('');
const carregando = ref(false);

// Quando volta do cadastro, a URL traz ?nova=<matrícula gerada>
// para mostrar a mensagem de sucesso com a matrícula
const nova = ref(route.query.nova || '');

// Busca os funcionários na API, aplicando a busca e o filtro escolhidos
async function carregar() {
    erro.value = '';
    carregando.value = true;
    try {
        const params = {};
        if (busca.value.trim()) params.busca = busca.value.trim();
        if (filtro.value === 'ativos') params.ativo = 'true';
        if (filtro.value === 'inativos') params.ativo = 'false';

        const { data } = await api.get('/funcionarios', { params });
        funcionarios.value = data;
    } catch (e) {
        erro.value = e.response?.data?.erro || 'Não foi possível carregar os funcionários.';
    } finally {
        carregando.value = false;
    }
}

// Ativa ou desativa o funcionário (pede confirmação antes)
// e recarrega a lista para mostrar a nova situação
async function alternarAtivo(func) {
    const acao = func.ativo ? 'desativar' : 'reativar';
    if (!confirm(`Deseja ${acao} ${func.nome}?`)) return;

    erro.value = '';
    try {
        await api.patch(`/funcionarios/${func.id_funcionario}/ativo`, { ativo: !func.ativo });
        await carregar();
    } catch (e) {
        erro.value = e.response?.data?.erro || 'Não foi possível alterar a situação.';
    }
}

// Busca com "espera" (debounce): só consulta a API 300 ms depois que
// o usuário PARA de digitar, em vez de fazer uma consulta a cada letra
let espera;
watch(busca, () => {
    clearTimeout(espera);
    espera = setTimeout(carregar, 300);
});
// O filtro de situação recarrega na hora
watch(filtro, carregar);

// Carrega a lista ao abrir a tela
onMounted(carregar);
</script>

<template>
    <Topo />

    <main class="conteudo">
        <div class="titulo">
            <h2>Funcionários</h2>
            <router-link to="/funcionarios/novo" class="botao">+ Novo funcionário</router-link>
        </div>

        <!-- Mensagem verde após cadastrar, com a matrícula gerada (o × fecha) -->
        <p v-if="nova" class="sucesso">
            Funcionário cadastrado. Matrícula de controle interno gerada: <strong>{{ nova }}</strong>
            <button class="fechar" @click="nova = ''">×</button>
        </p>

        <!-- Busca e filtro de situação -->
        <div class="filtros">
            <input v-model="busca" placeholder="Buscar por nome ou matrícula" />
            <select v-model="filtro">
                <option value="todos">Todos</option>
                <option value="ativos">Somente ativos</option>
                <option value="inativos">Somente inativos</option>
            </select>
        </div>

        <p v-if="erro" class="erro">{{ erro }}</p>

        <div class="tabela-area">
            <table>
                <thead>
                    <tr>
                        <th>Matrícula de controle</th>
                        <th>Matrícula do RH</th>
                        <th>Nome</th>
                        <th>Setor</th>
                        <th>Acesso</th>
                        <th>Situação</th>
                        <th></th>
                    </tr>
                </thead>
                <tbody>
                    <tr v-for="f in funcionarios" :key="f.id_funcionario">
                        <td>{{ f.matricula }}</td>
                        <td>{{ f.matricula_rh || '—' }}</td>
                        <td>{{ f.nome }}</td>
                        <td>{{ f.setor }}</td>
                        <!-- Se tem acesso, mostra perfil e login; senão, um traço -->
                        <td>{{ f.perfil ? `${f.perfil} (${f.login})` : '—' }}</td>
                        <!-- Selo verde (Ativo) ou vermelho (Inativo) -->
                        <td>
                            <span :class="['selo', f.ativo ? 'ativo' : 'inativo']">
                                {{ f.ativo ? 'Ativo' : 'Inativo' }}
                            </span>
                        </td>
                        <!-- Ações da linha -->
                        <td class="acoes">
                            <router-link :to="`/funcionarios/${f.id_funcionario}`" class="link">Editar</router-link>
                            <button class="link" @click="alternarAtivo(f)">
                                {{ f.ativo ? 'Desativar' : 'Reativar' }}
                            </button>
                        </td>
                    </tr>
                    <tr v-if="!carregando && funcionarios.length === 0">
                        <td colspan="7" class="vazio">Nenhum funcionário encontrado.</td>
                    </tr>
                </tbody>
            </table>
        </div>
    </main>
</template>

<!-- Estilos só desta tela -->
<style scoped>
.conteudo {
    padding: 24px 20px;
    max-width: 1100px;
    margin: 0 auto;
}

.titulo {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 16px;
}

h2 {
    margin: 0;
}

.filtros {
    display: flex;
    gap: 10px;
    margin-bottom: 14px;
    flex-wrap: wrap;
}

input,
select {
    padding: 9px 12px;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    font-size: .95rem;
    background: #fff;
}

/* Campo de busca ocupa o espaço que sobrar */
input {
    flex: 1;
    min-width: 220px;
}

.erro {
    color: #b91c1c;
    margin: 0 0 12px;
}

/* Caixa verde de sucesso */
.sucesso {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    margin: 0 0 14px;
    padding: 10px 14px;
    background: #dcfce7;
    color: #166534;
    border-radius: 8px;
    font-size: .92rem;
}

.fechar {
    background: none;
    border: 0;
    color: #166534;
    font-size: 1.2rem;
    cursor: pointer;
    padding: 0 4px;
}

.tabela-area {
    background: #fff;
    border-radius: 10px;
    box-shadow: 0 2px 10px rgba(0, 0, 0, .06);
    overflow-x: auto;
}

table {
    width: 100%;
    border-collapse: collapse;
}

th,
td {
    text-align: left;
    padding: 11px 14px;
    font-size: .92rem;
}

th {
    background: #f1f5f9;
    color: #475569;
    font-weight: 600;
    white-space: nowrap;
}

tr+tr td {
    border-top: 1px solid #e5e7eb;
}

/* Selo arredondado de situação */
.selo {
    padding: 3px 10px;
    border-radius: 999px;
    font-size: .8rem;
    font-weight: 600;
}

.selo.ativo {
    background: #dcfce7;
    color: #166534;
}

.selo.inativo {
    background: #fee2e2;
    color: #991b1b;
}

.acoes {
    text-align: right;
    white-space: nowrap;
}

/* Editar e Desativar com aparência de link */
a.link,
button.link {
    background: none;
    border: 0;
    color: #2563a8;
    cursor: pointer;
    font-size: .9rem;
    padding: 4px 6px;
    text-decoration: none;
}

a.link:hover,
button.link:hover {
    text-decoration: underline;
}

.botao {
    background: #2563a8;
    color: #fff;
    text-decoration: none;
    padding: 9px 16px;
    border-radius: 8px;
    font-size: .92rem;
    font-weight: 600;
}

.vazio {
    text-align: center;
    color: #6b7280;
    padding: 24px;
}
</style>