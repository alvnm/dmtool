import assert from 'node:assert/strict';
import test from 'node:test';
import { readCampaign, writeCampaign } from './campaignCloud.ts';
import {
  CONFLICT_MARK, SYNC_KEYS, applyChanges, baseFor, baseFromCloud, batchChanges, diffCampaign,
  hasChanges, mergeCollection,
} from './syncMerge.ts';

const CTX = { campaignId: 'campaña-1', encounterId: 'encuentro-1' };

/** PostgREST mínimo en memoria: upsert por client_id, borrado y páginas de `max` filas. */
function fakeCloud({ max = 1000, missing = [] } = {}) {
  const tables = {};
  const state = { tables, writes: 0, failWrites: false };
  state.client = {
    from(name) {
      const rows = (tables[name] ??= new Map());
      const error = missing.includes(name) ? { message: 'no existe', code: '42P01' }
        : null;
      let result;
      const query = {
        select() { result = () => ({ data: [...rows.values()], count: rows.size }); return query; },
        eq: () => query,
        order: () => query,
        range(from, to) {
          const all = result();
          result = () => ({ data: all.data.slice(from, Math.min(to + 1, from + max)), count: all.count });
          return query;
        },
        upsert(values) {
          result = () => {
            state.writes += values.length;
            values.forEach(v => rows.set(v.client_id, structuredClone({ id: `uuid-${v.client_id}`, ...v })));
            return {};
          };
          result.write = true;
          return query;
        },
        delete() { return query; },
        in(_col, ids) {
          result = () => { ids.forEach(id => rows.delete(id)); return {}; };
          result.write = true;
          return query;
        },
        then(ok, ko) {
          const failed = error ?? (result.write && state.failWrites ? { message: 'caída' } : null);
          return Promise.resolve(failed ? { data: null, error: failed } : { error: null, ...result() }).then(ok, ko);
        },
      };
      return query;
    },
  };
  return state;
}

/** Dispositivo con el mismo ciclo que `useCampaignData`: leer, fusionar, enviar. */
function device(cloud, codec = {}) {
  const self = {
    base: {},
    data: Object.fromEntries(SYNC_KEYS.map(k => [k, []])),
    async pull() {
      const snapshot = await readCampaign(cloud.client, CTX, codec.decrypt);
      for (const key of SYNC_KEYS) {
        if (!snapshot.data[key]) continue;
        self.data[key] = mergeCollection(key, baseFor(self.base, key, snapshot), self.data[key],
          snapshot.data[key], { unreadable: snapshot.unreadable[key] });
      }
      self.base = baseFromCloud(self.base, snapshot);
      return snapshot;
    },
    async push() {
      for (const batch of batchChanges(diffCampaign(self.base, self.data))) {
        await writeCampaign(cloud.client, CTX, batch, 'dm', codec.encrypt);
        self.base = applyChanges(self.base, batch);
      }
    },
    async sync() { await self.pull(); await self.push(); },
    /** Recarga de página: solo sobrevive lo guardado como JSON. */
    reload() {
      self.base = JSON.parse(JSON.stringify(self.base));
      self.data = JSON.parse(JSON.stringify(self.data));
    },
    find: (key, id) => self.data[key].find(row => row.id === id),
    edit(key, id, patch) { self.data[key] = self.data[key].map(r => (r.id === id ? { ...r, ...patch } : r)); },
    remove(key, id) { self.data[key] = self.data[key].filter(r => r.id !== id); },
  };
  return self;
}

const item = (id, extra = {}) => ({
  id, name: 'Poción de curación', type: 'Poción', rarity: 'Común', weight: 0.5, value_gp: 50,
  assigned_to: 'Bolsa General', description: '', quantity: 1, ...extra,
});
const note = (id, content) => ({ id, title: 'Pista', content, category: 'General', pinned: false });

async function pair(seed, options, codec) {
  const cloud = fakeCloud(options);
  const a = device(cloud, codec);
  const b = device(cloud, codec);
  Object.assign(a.data, seed);
  await a.sync();
  await b.sync();
  return { cloud, a, b };
}

test('dos objetos con el mismo nombre llegan a otro dispositivo y siguen en la nube', async () => {
  const { cloud, b } = await pair({
    items: [item('i1', { assigned_to: 'Ana' }), item('i2', { assigned_to: 'Beto' })],
  });
  await b.sync();
  assert.deepEqual(b.data.items.map(i => i.assigned_to), ['Ana', 'Beto']);
  assert.equal(cloud.tables.items.size, 2);
});

test('un dispositivo con datos antiguos recibe la edición y no la pisa', async () => {
  const { a, b, cloud } = await pair({ items: [item('i1'), item('i2')] });
  a.edit('items', 'i1', { quantity: 9 });
  await a.sync();
  b.reload();
  b.edit('items', 'i2', { quantity: 4 });
  await b.sync();
  await a.sync();
  for (const d of [a, b]) assert.deepEqual(d.data.items.map(i => i.quantity), [9, 4]);
  assert.equal(cloud.tables.items.get('i1').quantity, 9);
});

test('cambios en campos distintos de la misma fila se combinan', async () => {
  const { a, b } = await pair({ items: [item('i1')] });
  a.edit('items', 'i1', { quantity: 7 });
  b.edit('items', 'i1', { assigned_to: 'Lyra' });
  await a.sync(); await b.sync(); await a.sync();
  for (const d of [a, b]) {
    assert.equal(d.find('items', 'i1').quantity, 7);
    assert.equal(d.find('items', 'i1').assigned_to, 'Lyra');
  }
});

test('un borrado se propaga y no resucita, también tras recargar sin conexión', async () => {
  const { a, b, cloud } = await pair({ items: [item('i1'), item('i2')] });
  a.remove('items', 'i1');
  a.reload();
  await a.sync(); await b.sync(); await a.sync();
  for (const d of [a, b]) assert.deepEqual(d.data.items.map(i => i.id), ['i2']);
  assert.equal(cloud.tables.items.size, 1);
});

test('editar una fila borrada en otro dispositivo la conserva', async () => {
  const { a, b, cloud } = await pair({ items: [item('i1')] });
  a.remove('items', 'i1');
  b.edit('items', 'i1', { quantity: 3 });
  await a.sync(); await b.sync(); await a.sync();
  assert.equal(a.find('items', 'i1').quantity, 3);
  assert.equal(cloud.tables.items.size, 1);
});

test('una nota editada en los dos sitios conserva ambos textos y converge', async () => {
  const { a, b, cloud } = await pair({ notes: [note('n1', 'original')] });
  a.edit('notes', 'n1', { content: 'versión A' });
  b.edit('notes', 'n1', { content: 'versión B' });
  await a.sync(); await b.sync(); await a.sync();
  const text = a.find('notes', 'n1').content;
  assert.ok(text.includes('versión A') && text.includes('versión B') && text.includes(CONFLICT_MARK));
  assert.equal(b.find('notes', 'n1').content, text);
  const { writes } = cloud;
  await a.sync(); await b.sync();
  assert.equal(cloud.writes, writes);
});

test('una edición hecha durante el guardado queda pendiente', async () => {
  const { a } = await pair({ items: [item('i1')] });
  a.edit('items', 'i1', { quantity: 2 });
  const [batch] = batchChanges(diffCampaign(a.base, a.data));
  a.edit('items', 'i1', { quantity: 3 });
  a.base = applyChanges(a.base, batch);
  assert.equal(diffCampaign(a.base, a.data).upserts.items[0].quantity, 3);
});

test('un guardado fallido no se da por hecho', async () => {
  const { a, cloud } = await pair({ homebrew: [] });
  a.data.homebrew = [{ id: 'hb1', kind: 'rule', name: 'Regla', summary: '', fields: {}, tags: [] }];
  cloud.failWrites = true;
  await assert.rejects(a.push(), /caída/);
  assert.ok(hasChanges(diffCampaign(a.base, a.data)));
  cloud.failWrites = false;
  await a.sync();
  assert.equal(cloud.tables.homebrew_entries.size, 1);
});

test('una nota que no se puede descifrar no se vacía, ni se borra, ni se pisa', async () => {
  const codec = {
    encrypt: v => `enc:v1:${v}`,
    decrypt: v => { if (v.includes('roto')) throw new Error('clave'); return v.slice(7); },
  };
  const { a, cloud } = await pair({ notes: [note('n1', 'roto'), note('n2', 'bien')] }, {}, codec);
  const fresh = device(cloud, codec);
  const snapshot = await fresh.pull();
  await fresh.push();
  await a.sync();
  assert.deepEqual(snapshot.unreadable.notes, ['n1']);
  assert.deepEqual(fresh.data.notes.map(n => n.id), ['n2']);
  assert.equal(a.find('notes', 'n1').content, 'roto');
  assert.equal(cloud.tables.dm_notes.get('n1').content, 'enc:v1:roto');
});

test('una tabla sin migrar no borra los datos locales', async () => {
  const cloud = fakeCloud({ missing: ['homebrew_entries'] });
  const a = device(cloud);
  a.data.homebrew = [{ id: 'hb1', kind: 'rule', name: 'Regla', summary: '', fields: {}, tags: [] }];
  await a.sync(); await a.sync();
  assert.equal(a.data.homebrew.length, 1);
});

test('campañas de más de 1000 filas se leen enteras y se envían por lotes', async () => {
  const items = Array.from({ length: 2300 }, (_, i) => item(`i${i}`));
  const { a, b, cloud } = await pair({ items }, { max: 500 });
  await a.sync();
  assert.equal(b.data.items.length, 2300);
  assert.equal(cloud.tables.items.size, 2300);
  const batches = batchChanges({ upserts: { items }, deleted: {} });
  assert.ok(batches.every(x => JSON.stringify(x).length < 1_000_000));
});

test('la base de otra campaña no borra los datos locales', async () => {
  const { a } = await pair({ items: [item('i1')] });
  const other = { ...CTX, campaignId: 'otra', data: { items: [] }, unreadable: {} };
  assert.equal(baseFor(a.base, 'items', other), undefined);
  assert.equal(mergeCollection('items', undefined, a.data.items, []), a.data.items);
});

test('sin base manda la nube, salvo que hubiera cambios pendientes', () => {
  const local = [item('i1', { quantity: 1 })];
  const cloud = [item('i1', { quantity: 5 })];
  assert.equal(mergeCollection('items', undefined, local, cloud)[0].quantity, 5);
  assert.equal(mergeCollection('items', undefined, local, cloud, { preferLocal: true })[0].quantity, 1);
});

test('conserva los campos que solo existen en este dispositivo', async () => {
  const hero = { id: 'p1', name: 'Lyra', className: 'Barda', level: 3, ac: 13, maxHp: 20, wisMod: 1, initiative: 2 };
  const { a, b } = await pair({ party: [{ ...hero, sheet: { id: 'hoja' } }] });
  b.edit('party', 'p1', { level: 4 });
  await b.sync(); await a.sync();
  assert.equal(a.find('party', 'p1').level, 4);
  assert.deepEqual(a.find('party', 'p1').sheet, { id: 'hoja' });
});

test('reordenar la iniciativa llega al otro dispositivo', async () => {
  const c = id => ({ id, name: id, initiative: 10, hp_current: 5, hp_max: 5, ac: 10, is_player: false, conditions: [] });
  const { a, b } = await pair({ combatants: [c('c1'), c('c2'), c('c3')] });
  a.data.combatants = [2, 0, 1].map(i => a.data.combatants[i]);
  await a.sync(); await b.sync(); await a.sync();
  for (const d of [a, b]) assert.deepEqual(d.data.combatants.map(x => x.id), ['c3', 'c1', 'c2']);
});

test('sincronizar sin cambios no escribe nada', async () => {
  const { a, b, cloud } = await pair({
    items: [item('i1')],
    npcs: [{ id: 'npc1', name: 'Vaelen', race: 'Elfo', alignment: 'Neutral', disposition: 'Aliado' }],
    monsters: [{ id: 'mon-1', name: 'Gólem', isCustom: true }, { id: 'srd-1', name: 'Goblin' }],
  });
  const { writes } = cloud;
  const { items } = b.data;
  a.reload();
  await a.sync(); await b.sync();
  assert.equal(cloud.writes, writes);
  assert.equal(b.data.items, items);
  assert.equal(cloud.tables.monsters.size, 1);
});
