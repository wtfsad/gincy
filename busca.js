// Página de resultados: busca.html?q=<texto>
Shell.mount();

(function () {
  const $ = (s) => document.querySelector(s);
  const q = (new URLSearchParams(location.search).get('q') || '').trim().slice(0, 80);
  Search.field($('#pageSearch'), { value: q });

  const grid = $('#results'), none = $('#noResults'), count = $('#searchCount');

  function render() {
    if (!Search.norm(q)) {
      // sem pesquisa: mostra todas as peças
      document.title = 'Pesquisar · GINCY 26©';
      $('#searchTitle').textContent = 'Pesquisar';
      count.textContent = `Todas as peças (${PRODUCTS.length}). Digite o nome de uma peça para filtrar.`;
      grid.innerHTML = PRODUCTS.map(productCardHTML).join('');
      grid.hidden = false; none.hidden = true;
      return;
    }
    const found = Search.find(q);
    document.title = `“${q}” · Pesquisar · GINCY 26©`;
    $('#searchTitle').textContent = `Resultados para “${q}”`;
    grid.innerHTML = found.map(productCardHTML).join('');
    grid.hidden = found.length === 0;
    none.hidden = found.length > 0;
    count.textContent = found.length
      ? `${found.length} ${found.length === 1 ? 'peça encontrada' : 'peças encontradas'}.`
      : 'Nenhum produto encontrado.';
    count.classList.toggle('sr-only', found.length === 0);   // o aviso visível é o da seção abaixo
    if (!found.length) {
      $('#noText').textContent = `Não encontramos nenhuma peça parecida com “${q}”. Confira a escrita ou tente outra palavra, por exemplo o nome de uma camiseta do lookbook.`;
    }
  }
  render();
  Catalog.ready.then(render);   // atualiza o "Esgotado" quando a disponibilidade chega
})();
