/* =====================================================================
   CATÁLOGO — ÚNICA fonte de dados das peças (nomes, preços, imagens,
   tamanhos e estoque). Todas as páginas leem daqui.

   O QUE AINDA PRECISA SER PREENCHIDO (não foi informado, então ficou vazio):
   - sizes:       tamanhos e estoque, ex.:  sizes: { P: 4, M: 10, G: 0 }
                  (0 = indisponível). Enquanto estiver vazio, a página da
                  peça mostra "tamanhos em atualização" e não permite comprar.
   - description: texto de descrição da peça.
   - specs:       linhas extras da ficha técnica, ex.:
                  specs: [{ label: 'Composição', value: '...' }]
   - SIZE_GUIDE:  tabela de medidas, ex.:
                  { columns: ['Largura', 'Comprimento'],
                    rows: [{ size: 'P', values: ['52 cm', '70 cm'] }] }
   ===================================================================== */

const SITE = {
  collection: 'GINCY 26©',
  whatsapp: '5511977658526',
  instagram: 'gincybr',
};

const SIZE_GUIDE = null; // tabela de medidas ainda não informada (veja acima)

// Monta o caminho das imagens de uma peça: assets/produtos/<id>/<n>.<ext> (+ miniatura <n>-t.<ext>)
const img = (id, n, ext, kind, alt) => ({
  src: `assets/produtos/${id}/${n}.${ext}`,
  thumb: `assets/produtos/${id}/${n}-t.${ext}`,
  kind, // 'pack' = peça em fundo transparente · 'photo' = foto de ambiente
  alt,
});

const PRODUCTS = [
  {
    id: 'dollar', name: 'Gincy Dollar', price: 17990,
    description: '', specs: [], sizes: {},
    images: [
      img('dollar', 1, 'png', 'pack', 'Gincy Dollar, costas'),
      img('dollar', 2, 'png', 'pack', 'Gincy Dollar, frente'),
      img('dollar', 3, 'jpg', 'photo', 'Gincy Dollar vestida, foto 1'),
      img('dollar', 4, 'jpg', 'photo', 'Gincy Dollar vestida, foto 2'),
    ],
  },
  {
    id: 'dom-perignon', name: 'Gincy Dom Pérignon', price: 17990,
    description: '', specs: [], sizes: {},
    images: [
      img('dom-perignon', 1, 'png', 'pack', 'Gincy Dom Pérignon, costas'),
      img('dom-perignon', 2, 'png', 'pack', 'Gincy Dom Pérignon, frente'),
      img('dom-perignon', 3, 'jpg', 'photo', 'Gincy Dom Pérignon vestida, foto 1'),
    ],
  },
  {
    id: 'paris', name: 'Gincy Paris', price: 17990,
    description: '', specs: [], sizes: {},
    images: [
      img('paris', 1, 'png', 'pack', 'Gincy Paris, costas'),
      img('paris', 2, 'png', 'pack', 'Gincy Paris, frente'),
      img('paris', 3, 'jpg', 'photo', 'Gincy Paris vestida, foto 1'),
      img('paris', 4, 'jpg', 'photo', 'Gincy Paris vestida, foto 2'),
    ],
  },
  {
    id: 'graffiti', name: 'Gincy Graffiti', price: 17990,
    description: '', specs: [], sizes: {},
    images: [
      img('graffiti', 1, 'png', 'pack', 'Gincy Graffiti, costas'),
      img('graffiti', 2, 'png', 'pack', 'Gincy Graffiti, frente'),
      img('graffiti', 3, 'jpg', 'photo', 'Gincy Graffiti vestida, foto 1'),
    ],
  },
];
