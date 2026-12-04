/* =====================================================================
   CATÁLOGO — ÚNICA fonte de dados das peças (nomes, preços, imagens).
   Todas as páginas leem daqui.

   ESTOQUE: não fica neste arquivo. Ele é lançado pela página admin.html
   (banco Firestore). O cliente só vê se cada tamanho (P, M, G, GG) está
   disponível ou esgotado, nunca a quantidade.

   O QUE AINDA PRECISA SER PREENCHIDO (não foi informado, então ficou vazio):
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
  cartOpen: true,      // true = "Adicionar ao carrinho" liberado nas páginas das peças
  checkoutOpen: false, // false = "Finalizar compra" (pagamento) continua desativado. Mude para true quando o pagamento existir.
};

// Numeração única de todas as peças. Cada peça tem uma cor só (sem variação de cor).
const SIZES = ['P', 'M', 'G', 'GG'];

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
    description: '', specs: [],
    images: [
      img('dollar', 1, 'png', 'pack', 'Gincy Dollar, costas'),
      img('dollar', 2, 'png', 'pack', 'Gincy Dollar, frente'),
      img('dollar', 3, 'jpg', 'photo', 'Gincy Dollar vestida, foto 1'),
      img('dollar', 4, 'jpg', 'photo', 'Gincy Dollar vestida, foto 2'),
    ],
  },
  {
    id: 'dom-perignon', name: 'Gincy Dom Pérignon', price: 17990,
    description: '', specs: [],
    images: [
      img('dom-perignon', 1, 'png', 'pack', 'Gincy Dom Pérignon, costas'),
      img('dom-perignon', 2, 'png', 'pack', 'Gincy Dom Pérignon, frente'),
      img('dom-perignon', 3, 'jpg', 'photo', 'Gincy Dom Pérignon vestida, foto 1'),
    ],
  },
  {
    id: 'paris', name: 'Gincy Paris', price: 17990,
    description: '', specs: [],
    images: [
      img('paris', 1, 'png', 'pack', 'Gincy Paris, costas'),
      img('paris', 2, 'png', 'pack', 'Gincy Paris, frente'),
      img('paris', 3, 'jpg', 'photo', 'Gincy Paris vestida, foto 1'),
      img('paris', 4, 'jpg', 'photo', 'Gincy Paris vestida, foto 2'),
    ],
  },
  {
    id: 'graffiti', name: 'Gincy Graffiti', price: 17990,
    description: '', specs: [],
    images: [
      img('graffiti', 1, 'png', 'pack', 'Gincy Graffiti, costas'),
      img('graffiti', 2, 'png', 'pack', 'Gincy Graffiti, frente'),
      img('graffiti', 3, 'jpg', 'photo', 'Gincy Graffiti vestida, foto 1'),
    ],
  },
];
