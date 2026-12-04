/* =====================================================================
   Endereços da cliente (ficam na conta, no Firestore):
     users/<uid>/addresses/<id>
   Usado pela página "Minha conta" e, no futuro, pelo checkout, que deve
   chamar Addresses.getDefault(user) para já vir com o endereço principal
   preenchido (a cliente poderá trocar ou editar na hora da compra).
   Depende de auth.js (GincyAuth).
   ===================================================================== */
const Addresses = {
  MAX: 5,
  UFS: ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'],

  async _col(user) {
    const db = await GincyAuth.db();
    return { db, col: db.collection('users').doc(user.uid).collection('addresses') };
  },

  /* principal primeiro, depois os mais recentes */
  async list(user) {
    const { col } = await this._col(user);
    const snap = await col.get();
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0) || (b.created || 0) - (a.created || 0));
  },

  async getDefault(user) {
    const all = await this.list(user);
    return all.find((a) => a.isDefault) || all[0] || null;
  },

  /* valida e limpa os campos do formulário. Devolve { data } ou { error, field } */
  clean(raw) {
    const t = (v) => String(v == null ? '' : v).trim().replace(/\s+/g, ' ');
    const d = {
      name: t(raw.name), cep: String(raw.cep || '').replace(/\D/g, ''), phone: t(raw.phone),
      street: t(raw.street), number: t(raw.number), complement: t(raw.complement),
      district: t(raw.district), city: t(raw.city), state: t(raw.state).toUpperCase(),
    };
    if (!d.name) return { error: 'Digite o nome de quem vai receber.', field: 'name' };
    if (d.cep.length !== 8) return { error: 'O CEP precisa ter 8 números.', field: 'cep' };
    if (d.phone && !/^\d{10,11}$/.test(d.phone.replace(/\D/g, ''))) return { error: 'Telefone inválido. Use DDD + número.', field: 'phone' };
    if (!d.street) return { error: 'Digite a rua.', field: 'street' };
    if (!d.number) return { error: 'Digite o número (ou "s/n").', field: 'number' };
    if (!d.district) return { error: 'Digite o bairro.', field: 'district' };
    if (!d.city) return { error: 'Digite a cidade.', field: 'city' };
    if (!this.UFS.includes(d.state)) return { error: 'Escolha o estado.', field: 'state' };
    return { data: d };
  },

  /* cria (id vazio) ou edita. O primeiro endereço sempre vira o principal. */
  async save(user, id, data, makeDefault) {
    const { db, col } = await this._col(user);
    const all = await this.list(user);
    const mine = id ? all.find((a) => a.id === id) : null;
    if (!id && all.length >= this.MAX) { const e = new Error('limit'); e.code = 'limit'; throw e; }
    const others = all.filter((a) => a.id !== id);
    const isDefault = !!makeDefault || !!(mine && mine.isDefault) || others.length === 0;
    const batch = db.batch();
    if (isDefault) others.forEach((a) => { if (a.isDefault) batch.update(col.doc(a.id), { isDefault: false }); });
    const ref = id ? col.doc(id) : col.doc();
    batch.set(ref, { ...data, isDefault, created: (mine && mine.created) || Date.now(), updated: Date.now() });
    await batch.commit();
  },

  async setDefault(user, id) {
    const { db, col } = await this._col(user);
    const all = await this.list(user);
    const batch = db.batch();
    all.forEach((a) => { if (a.id !== id && a.isDefault) batch.update(col.doc(a.id), { isDefault: false }); });
    batch.update(col.doc(id), { isDefault: true });
    await batch.commit();
  },

  /* exclui; se era o principal, o mais recente que sobrar passa a ser */
  async remove(user, id) {
    const { db, col } = await this._col(user);
    const all = await this.list(user);
    const gone = all.find((a) => a.id === id);
    const batch = db.batch();
    batch.delete(col.doc(id));
    const rest = all.filter((a) => a.id !== id);
    if (gone && gone.isDefault && rest.length) batch.update(col.doc(rest[0].id), { isDefault: true });
    await batch.commit();
  },
};
