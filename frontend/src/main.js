// ============================================================
// main.js: ponto de entrada do front-end.
// Cria o app Vue, liga o router (as rotas/telas) e mostra
// tudo dentro da <div id="app"> do index.html.
// ============================================================

import { createApp } from 'vue';
import App from './App.vue';
import router from './router.js';

createApp(App).use(router).mount('#app');