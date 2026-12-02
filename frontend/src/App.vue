<!-- ============================================================
     App.vue: componente RAIZ do front-end.
     Não tem tela própria: só mostra a página da rota atual
     e define os estilos globais do sistema.
     ============================================================ -->

<template>
  <!-- Aqui o Vue Router coloca a tela correspondente à URL
       (Login, Home, Produtos, Relatórios...) -->
  <router-view />
</template>

<!-- Estilos GLOBAIS (sem "scoped"): valem para o sistema inteiro -->
<style>
/* Largura e altura dos elementos passam a incluir padding e borda (facilita o layout) */
* {
  box-sizing: border-box;
}

/* Fonte padrão do sistema operacional, fundo cinza claro e texto escuro em todas as telas */
body {
  margin: 0;
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  background: #f4f6f9;
  color: #1f2937;
}
</style>