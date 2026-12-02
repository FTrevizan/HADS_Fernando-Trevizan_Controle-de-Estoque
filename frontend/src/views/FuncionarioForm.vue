<!-- ============================================================
     Tela de CADASTRO / EDIÇÃO DE FUNCIONÁRIO
     A mesma tela serve para os dois casos:
       /funcionarios/novo     -> cadastro (sem id na URL)
       /funcionarios/:id      -> edição (com id na URL)
     ============================================================ -->

<script setup>
import { ref, computed, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import api from '../api.js';
import Topo from '../components/Topo.vue';
import { SETORES } from '../setores.js';   // Lista fixa de setores usada no select

const route = useRoute();
const router = useRouter();

// Usuário logado: só o ADMINISTRADOR vê e altera os campos de acesso (login/senha/perfil)
const usuario = JSON.parse(localStorage.getItem('usuario') || '{}');
const ehAdmin = usuario.perfil === 'ADMINISTRADOR';

const id = route.params.id; // sem id = cadastro novo
const editando = computed(() => !!id);

// Dados do formulário
const matriculaControle = ref('');   // gerada pelo sistema, só aparece na edição
const form = ref({ nome: '', setor: '', matricula_rh: '', login: '', senha: '', perfil: '' });
const temAcesso = ref(false);        // checkbox "Dar acesso ao sistema"
const jaTinhaAcesso = ref(false);    // se o funcionário já tinha login antes de editar
const erro = ref('');
const salvando = ref(false);

// se o funcionário tem um setor antigo que não está na lista, ele continua aparecendo
const opcoesSetor = computed(() => {
    const atual = form.value.setor;
    return atual && !SETORES.includes(atual) ? [atual, ...SETORES] : SETORES;
});

// Na edição, busca os dados do funcionário na API e preenche o formulário
onMounted(async () => {
    if (!editando.value) return;
    try {
        const { data } = await api.get(`/funcionarios/${id}`);
        matriculaControle.value = data.matricula;
        form.value = {
            nome: data.nome,
            setor: data.setor,
            matricula_rh: data.matricula_rh || '',
            login: data.login || '',
            senha: '',               // a senha nunca volta da API; fica em branco
            perfil: data.perfil || '',
        };
        temAcesso.value = !!data.login;
        jaTinhaAcesso.value = !!data.login;
    } catch (e) {
        erro.value = e.response?.data?.erro || 'Não foi possível carregar o funcionário.';
    }
});

// Envia o formulário: PUT na edição, POST no cadastro
async function salvar() {
    erro.value = '';
    salvando.value = true;

    // matrícula do RH em branco: o sistema gera (cadastro) ou mantém a atual (edição)
    const corpo = {
        nome: form.value.nome,
        setor: form.value.setor,
        matricula_rh: form.value.matricula_rh,
    };

    // só o administrador envia dados de acesso
    if (ehAdmin && temAcesso.value) {
        corpo.login = form.value.login;
        corpo.perfil = form.value.perfil;
        // senha só é enviada se foi digitada (em branco = mantém a atual)
        if (form.value.senha) corpo.senha = form.value.senha;
    }

    try {
        if (editando.value) {
            await api.put(`/funcionarios/${id}`, corpo);
            router.push({ name: 'funcionarios' });
        } else {
            const { data } = await api.post('/funcionarios', corpo);
            // a lista mostra a matrícula de controle que o sistema gerou
            router.push({ name: 'funcionarios', query: { nova: data.matricula } });
        }
    } catch (e) {
        erro.value = e.response?.data?.erro || 'Não foi possível salvar.';
    } finally {
        salvando.value = false;
    }
}
</script>

<template>
    <Topo />

    <main class="conteudo">
        <!-- Título muda conforme o modo -->
        <h2>{{ editando ? 'Editar funcionário' : 'Novo funcionário' }}</h2>

        <!-- @submit.prevent evita recarregar a página e chama salvar() -->
        <form class="cartao" @submit.prevent="salvar">
            <!-- edição: controle bloqueada e RH editável -->
            <div v-if="editando" class="linha">
                <label>Matrícula de controle
                    <input :value="matriculaControle" disabled />
                </label>
                <label>Matrícula do RH
                    <input v-model.trim="form.matricula_rh" />
                </label>
            </div>

            <!-- cadastro: controle automática e RH opcional -->
            <template v-else>
                <p class="info">
                    A <strong>matrícula de controle interno</strong> será gerada automaticamente ao salvar.
                </p>
                <label>Matrícula do RH
                    <input v-model.trim="form.matricula_rh" placeholder="Gerada automaticamente se ficar em branco" />
                </label>
            </template>

            <label>Nome
                <input v-model.trim="form.nome" required />
            </label>

            <label>Setor
                <select v-model="form.setor" required>
                    <option value="" disabled>Selecione</option>
                    <option v-for="s in opcoesSetor" :key="s" :value="s">{{ s }}</option>
                </select>
            </label>

            <!-- Bloco de acesso ao sistema: só aparece para o administrador -->
            <template v-if="ehAdmin">
                <!-- Checkbox só aparece se o funcionário ainda não tem login -->
                <label v-if="!jaTinhaAcesso" class="check">
                    <input type="checkbox" v-model="temAcesso" />
                    Dar acesso ao sistema (login)
                </label>

                <template v-if="temAcesso">
                    <label>Login
                        <input v-model.trim="form.login" autocomplete="off" />
                    </label>

                    <!-- autocomplete="new-password" evita o navegador preencher a senha salva -->
                    <label>Senha
                        <input v-model="form.senha" type="password" autocomplete="new-password"
                            :placeholder="jaTinhaAcesso ? 'Deixe em branco para manter a atual' : 'Mínimo 6 caracteres'" />
                    </label>

                    <label>Perfil
                        <select v-model="form.perfil">
                            <option value="" disabled>Selecione</option>
                            <option value="ADMINISTRADOR">Administrador</option>
                            <option value="ALMOXARIFADO">Almoxarifado</option>
                            <option value="COMPRAS">Compras</option>
                        </select>
                    </label>
                </template>
            </template>

            <p v-if="erro" class="erro">{{ erro }}</p>

            <div class="botoes">
                <button type="button" class="secundario" @click="router.push({ name: 'funcionarios' })">
                    Cancelar
                </button>
                <!-- Botão desativado enquanto salva, para evitar clique duplo -->
                <button :disabled="salvando">{{ salvando ? 'Salvando...' : 'Salvar' }}</button>
            </div>
        </form>
    </main>
</template>

<!-- Estilos só desta tela -->
<style scoped>
.conteudo {
    padding: 24px 20px;
    max-width: 520px;
    margin: 0 auto;
}

h2 {
    margin: 0 0 16px;
}

/* Caixa branca do formulário */
.cartao {
    background: #fff;
    padding: 24px;
    border-radius: 12px;
    box-shadow: 0 2px 10px rgba(0, 0, 0, .06);
    display: flex;
    flex-direction: column;
    gap: 14px;
}

/* Duas colunas lado a lado (matrícula de controle e do RH) */
.linha {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
}

label {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: .9rem;
    font-weight: 600;
}

label.check {
    flex-direction: row;
    align-items: center;
    gap: 8px;
    font-weight: 500;
}

input,
select {
    padding: 10px 12px;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    font-size: 1rem;
    background: #fff;
    font-family: inherit;
    width: 100%;
}

/* Campo bloqueado (matrícula de controle) */
input:disabled {
    background: #f1f5f9;
    color: #475569;
    cursor: not-allowed;
}

input[type='checkbox'] {
    width: 18px;
    height: 18px;
    padding: 0;
}

input:focus,
select:focus {
    outline: 2px solid #2563a8;
    border-color: transparent;
}

/* Caixa azul de aviso */
.info {
    margin: 0;
    padding: 10px 12px;
    background: #eff6ff;
    color: #1e40af;
    border-radius: 8px;
    font-size: .9rem;
}

.botoes {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    margin-top: 6px;
}

button {
    padding: 10px 18px;
    border: 0;
    border-radius: 8px;
    background: #2563a8;
    color: #fff;
    font-size: .95rem;
    font-weight: 600;
    cursor: pointer;
}

button.secundario {
    background: #e5e7eb;
    color: #1f2937;
}

button:disabled {
    opacity: .5;
    cursor: not-allowed;
}

.erro {
    margin: 0;
    color: #b91c1c;
    font-size: .9rem;
}

/* Em telas pequenas (celular), as duas colunas viram uma só */
@media (max-width: 480px) {
    .linha {
        grid-template-columns: 1fr;
    }
}
</style>