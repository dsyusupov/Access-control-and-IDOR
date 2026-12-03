'use strict';
/*
 * VulnShop — НАМЕРЕННО УЯЗВИМОЕ приложение для тренировки Access Control и IDOR.
 * НИКОГДА не выставляйте его в интернет. Слушает только 127.0.0.1.
 */
const express = require('express');
const crypto = require('crypto');
const path = require('path');

const PORT = process.env.PORT || 3000;
// По умолчанию только localhost. Чтобы открыть доступ из локальной сети (например, с Kali в VirtualBox): npm run start:lan
const HOST = process.env.HOST || '127.0.0.1';

const app = express();
app.disable('x-powered-by');
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const md5 = (s) => crypto.createHash('md5').update(String(s)).digest('hex');
const b64 = (s) => Buffer.from(String(s)).toString('base64');
const unb64 = (s) => Buffer.from(String(s), 'base64').toString();

/* ------------------------------------------------------------------ */
/* Список заданий и флаги                                              */
/* ------------------------------------------------------------------ */
const CHALLENGES = [
  // IDOR
  { id: 'idor-profile', cat: 'IDOR', diff: 1, title: 'Чужой профиль', hint: 'Откройте свой профиль и посмотрите, как запрашивается пользователь.' },
  { id: 'idor-edit-profile', cat: 'IDOR', diff: 1, title: 'Изменить чужой профиль (write IDOR)', hint: 'Чтение — это не всё. Какие методы принимает эндпоинт пользователя?' },
  { id: 'idor-invoice', cat: 'IDOR', diff: 1, title: 'Чужой счёт', hint: 'Номер счёта идёт по порядку.' },
  { id: 'idor-note-delete', cat: 'IDOR', diff: 1, title: 'Удалить чужую заметку', hint: 'DELETE тоже должен проверять владельца.' },
  { id: 'idor-order-cancel', cat: 'IDOR', diff: 2, title: 'Отменить чужой заказ', hint: 'Действие над заказом, а не просмотр.' },
  { id: 'idor-transfer', cat: 'IDOR', diff: 2, title: 'Перевод с чужого счёта', hint: 'Кто определяет, с какого счёта списываются деньги? Перехватите запрос.' },
  { id: 'idor-password', cat: 'IDOR', diff: 2, title: 'Смена пароля другому пользователю', hint: 'Посмотрите тело запроса смены пароля. Чего в нём не хватает?' },
  { id: 'idor-base64', cat: 'IDOR', diff: 2, title: 'Закодированный ID (base64)', hint: 'Ссылка на сообщение выглядит случайной. Она такая?' },
  { id: 'idor-md5', cat: 'IDOR', diff: 3, title: 'Хэшированный ID (md5)', hint: 'Хэш от чего-то очень предсказуемого. Посчитайте сами.' },
  { id: 'idor-uuid', cat: 'IDOR', diff: 3, title: 'UUID утёк в другом месте', hint: 'UUID не угадать — но можно найти. Где приложение показывает чужие данные публично?' },
  { id: 'idor-param', cat: 'IDOR', diff: 2, title: 'ID в query-параметре', hint: 'Некоторые эндпоинты принимают необязательный параметр, которого нет в UI.' },
  { id: 'idor-tenant', cat: 'IDOR', diff: 2, title: 'Межорганизационный доступ (cross-tenant)', hint: 'Организация вашего пользователя — не единственная.' },
  // Access control
  { id: 'fla-admin-api', cat: 'Access Control', diff: 1, title: 'Админский API без проверки роли', hint: 'Ссылка в UI скрыта, но проверяет ли её сервер? Ищите по логике.' },
  { id: 'fla-method', cat: 'Access Control', diff: 2, title: 'Обход через HTTP-метод', hint: 'GET закрыт. А остальные методы на этом пути?' },
  { id: 'fla-cookie', cat: 'Access Control', diff: 2, title: 'Подделка сессионной куки', hint: 'Раскодируйте cookie session. Подписана ли она?' },
  { id: 'ma-profile', cat: 'Access Control', diff: 2, title: 'Mass assignment в профиле', hint: 'Что произойдёт, если отправить в PUT /api/profile лишнее поле?' },
  { id: 'ma-register', cat: 'Access Control', diff: 2, title: 'Mass assignment при регистрации', hint: 'Регистрация создаёт объект пользователя из вашего JSON.' },
  { id: 'bypass-header', cat: 'Access Control', diff: 2, title: 'Доверие заголовку (internal only)', hint: 'Сервис "только для внутренней сети". Как он определяет, что вы внутри?' },
  { id: 'bypass-referer', cat: 'Access Control', diff: 2, title: 'Контроль доступа по Referer', hint: 'Откуда вы пришли — не значит, кто вы.' },
  { id: 'bypass-case', cat: 'Access Control', diff: 3, title: 'Обход фильтра пути (регистр)', hint: '/admin закрыт фильтром. Ищите секреты рядом с /admin/…' },
  { id: 'api-version', cat: 'Access Control', diff: 2, title: 'Старая версия API', hint: 'UI использует /api/v2/. Что было раньше?' },
  { id: 'fla-refund', cat: 'Access Control', diff: 3, title: 'Одобрение возврата без прав админа', hint: 'Многошаговый процесс: кто имеет право на последний шаг?' },
  { id: 'param-admin', cat: 'Access Control', diff: 2, title: 'Админ-режим через параметр', hint: 'Аналитика может показывать больше, если ее "попросить".' },
  { id: 'forced-browsing', cat: 'Access Control', diff: 1, title: 'Forced browsing (забытые файлы)', hint: 'Что просит не индексировать robots.txt?' },
];
const solved = new Set();
const flagFor = (id) => 'FLAG{' + id + '_' + md5('vulnshop-salt-' + id).slice(0, 8) + '}';

/* SSE: страница узнаёт о решённых заданиях сразу, даже если они решены в Burp/curl */
const sseClients = new Set();
function notifyClients() {
  for (const c of sseClients) c.write('event: update\ndata: ' + solved.size + '\n\n');
}
setInterval(() => { for (const c of sseClients) c.write(': ping\n\n'); }, 25000).unref();

function win(res, id, data) {
  const isNew = !solved.has(id);
  solved.add(id);
  if (isNew) notifyClients();
  const f = flagFor(id);
  res.json(Array.isArray(data) ? { data, _flag: f } : { ...data, _flag: f });
}

/* ------------------------------------------------------------------ */
/* Данные (в памяти)                                                   */
/* ------------------------------------------------------------------ */
let users, orders, invoices, notes, messages, documents, reviews, wishlists, refunds, orgs;
let nextUserId, nextNoteId, nextRefundId;

function seed() {
  users = [
    { id: 1, username: 'admin', password: 'admin123', email: 'admin@vulnshop.local', role: 'admin', phone: '+1-555-0100', address: 'HQ, 1 Admin St', balance: 10000, apiKey: 'ak_live_admin_9f3a1c', orgId: 1, secret: 'Master recovery phrase: correct horse battery staple' },
    { id: 2, username: 'alice', password: 'alice123', email: 'alice@example.com', role: 'user', phone: '+1-555-0102', address: '12 Maple Ave', balance: 500, apiKey: 'ak_live_alice_77d2e0', orgId: 1, secret: '' },
    { id: 3, username: 'bob', password: 'bob123', email: 'bob@example.com', role: 'user', phone: '+1-555-0103', address: '34 Oak Street', balance: 300, apiKey: 'ak_live_bob_c41b88', orgId: 2, secret: 'Bob\'s bank PIN is 4821' },
    { id: 4, username: 'carol', password: 'carol123', email: 'carol@example.com', role: 'user', phone: '+1-555-0104', address: '56 Pine Road', balance: 800, apiKey: 'ak_live_carol_20aa5d', orgId: 2, secret: '' },
  ];
  nextUserId = 5;

  orders = [
    { id: 1, userId: 2, item: 'Laptop', amount: 1200, status: 'paid' },
    { id: 2, userId: 2, item: 'Mouse', amount: 25, status: 'paid' },
    { id: 3, userId: 3, item: 'Phone', amount: 800, status: 'paid' },
    { id: 4, userId: 3, item: 'Headphones', amount: 150, status: 'paid' },
    { id: 5, userId: 4, item: 'Monitor', amount: 400, status: 'paid' },
    { id: 6, userId: 1, item: 'Server rack', amount: 5000, status: 'paid' },
  ];

  invoices = orders.map((o) => {
    const u = users.find((x) => x.id === o.userId);
    return { id: o.id, userId: o.userId, text: `INVOICE #${o.id}\nCustomer: ${u.username} <${u.email}>\nShip to: ${u.address}\nPhone: ${u.phone}\nPaid with card ending 4242\nItem: ${o.item}\nTotal: $${o.amount}` };
  });

  notes = [
    { id: 1, userId: 2, text: 'Shopping list: milk, eggs' },
    { id: 2, userId: 2, text: 'Wi-Fi password at home: sunshine2024' },
    { id: 3, userId: 3, text: 'TODO: call the dentist' },
    { id: 4, userId: 3, text: 'Server room code: 7731' },
    { id: 5, userId: 4, text: 'Birthday gift ideas for Bob' },
    { id: 6, userId: 1, text: 'Rotate production API keys on Friday' },
    { id: 7, userId: 1, text: 'Offshore account: CH93 0076 2011 6238 5295 7' },
  ];
  nextNoteId = 8;

  messages = [
    { n: 1001, from: 2, to: 3, text: 'Hi Bob, did you get my invoice?' },
    { n: 1002, from: 3, to: 2, text: 'Yes Alice, paying tomorrow.' },
    { n: 1003, from: 4, to: 3, text: 'Your temporary VPN password is: Tr0ub4dor&3' },
    { n: 1004, from: 1, to: 4, text: 'Carol, the admin panel creds were reset. Check your mail.' },
    { n: 1005, from: 1, to: 2, text: 'Alice, quarterly budget is attached to the handbook.' },
  ];

  documents = [
    { uuid: crypto.randomUUID(), userId: 2, title: 'Alice CV', content: 'Alice — Senior QA engineer, 8 years of experience.' },
    { uuid: crypto.randomUUID(), userId: 3, title: 'Bob Contract', content: 'Employment contract: salary $9,500/month. CONFIDENTIAL.' },
    { uuid: crypto.randomUUID(), userId: 4, title: 'Carol Tax Return', content: 'SSN 123-45-6789, income $84,000.' },
    { uuid: crypto.randomUUID(), userId: 1, title: 'Company Handbook (internal)', content: 'Internal handbook. Board-only: acquisition planned for Q3.' },
  ];

  reviews = [
    { author: 'carol', text: 'Great shop, fast delivery!', documentId: documents[2].uuid },
    { author: 'alice', text: 'Loved the shared company handbook!', documentId: documents[3].uuid },
    { author: 'bob', text: 'Support was helpful.', documentId: documents[1].uuid },
  ];

  wishlists = {
    1: ['Rack mount UPS', 'Hardware token'],
    2: ['Mechanical keyboard', 'Standing desk'],
    3: ['Gaming chair', 'Drone (surprise gift for Carol!)'],
    4: ['Bluetooth speaker', 'Yoga mat'],
  };

  refunds = [{ id: 1, orderId: 3, userId: 3, amount: 800, status: 'pending' }];
  nextRefundId = 2;

  orgs = [
    { id: 1, name: 'Acme Corp', billingToken: 'bill_acme_5c1f0a' },
    { id: 2, name: 'Globex Inc', billingToken: 'bill_globex_a98e22' },
  ];
}
seed();

const pub = (u) => ({ id: u.id, username: u.username, email: u.email, role: u.role, phone: u.phone, address: u.address, balance: u.balance, apiKey: u.apiKey, orgId: u.orgId, secret: u.secret });

/* ------------------------------------------------------------------ */
/* Аутентификация: cookie session = base64(JSON)  (УЯЗВИМО: без подписи) */
/* ------------------------------------------------------------------ */
app.use((req, res, next) => {
  const m = /(?:^|;\s*)session=([^;]+)/.exec(req.headers.cookie || '');
  if (m) {
    try {
      const t = JSON.parse(unb64(decodeURIComponent(m[1])));
      if (t && typeof t === 'object') req.user = t;
    } catch (e) { /* игнорируем */ }
  }
  next();
});

const me = (req) => Number(req.user && req.user.id);
const isAdmin = (req) => !!req.user && req.user.role === 'admin';
const dbUser = (req) => users.find((u) => u.id === me(req));

/* ------------------------------------------------------------------ */
/* УЯЗВИМО: фильтр /admin чувствителен к регистру, а роутинг — нет      */
/* ------------------------------------------------------------------ */
app.use((req, res, next) => {
  if (req.path.startsWith('/admin') && !isAdmin(req)) {
    return res.status(403).json({ error: 'Admins only' });
  }
  next();
});

/* Требуем логин для всех /api кроме открытых */
const OPEN = ['/api/login', '/api/register', '/api/public/', '/api/lab/', '/api/internal/', '/api/debug/'];
app.use('/api', (req, res, next) => {
  const p = '/api' + req.path;
  if (OPEN.some((o) => p.startsWith(o))) return next();
  if (!req.user) return res.status(401).json({ error: 'Login required' });
  next();
});

/* ---------------- Auth ---------------- */
app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};
  const u = users.find((x) => x.username === username && x.password === password);
  if (!u) return res.status(401).json({ error: 'Invalid credentials' });
  const token = b64(JSON.stringify({ id: u.id, username: u.username, role: u.role }));
  res.setHeader('Set-Cookie', `session=${token}; Path=/`);
  res.json({ ok: true, user: pub(u) });
});

app.post('/api/logout', (req, res) => {
  res.setHeader('Set-Cookie', 'session=; Path=/; Max-Age=0');
  res.json({ ok: true });
});

// [ma-register] Object.assign с телом запроса -> можно задать role, balance, id...
app.post('/api/register', (req, res) => {
  const body = req.body || {};
  if (!body.username || !body.password) return res.status(400).json({ error: 'username and password required' });
  if (users.some((u) => u.username === body.username)) return res.status(409).json({ error: 'username taken' });
  const u = { id: nextUserId++, role: 'user', email: '', phone: '', address: '', balance: 100, apiKey: 'ak_live_' + crypto.randomBytes(3).toString('hex'), orgId: null, secret: '' };
  Object.assign(u, body);
  users.push(u);
  wishlists[u.id] = [];
  if (u.role === 'admin') return win(res, 'ma-register', { ok: true, user: pub(u) });
  res.json({ ok: true, user: pub(u) });
});

app.get('/api/me', (req, res) => {
  const u = dbUser(req);
  const out = u ? pub(u) : { ...req.user };
  out.reportId = md5(out.id);
  res.json(out);
});

/* ---------------- Профиль ---------------- */
// [idor-profile]
app.get('/api/users/:id', (req, res) => {
  const u = users.find((x) => x.id === Number(req.params.id));
  if (!u) return res.status(404).json({ error: 'Not found' });
  if (u.id !== me(req)) return win(res, 'idor-profile', pub(u));
  res.json(pub(u));
});

// [idor-edit-profile]
app.put('/api/users/:id', (req, res) => {
  const u = users.find((x) => x.id === Number(req.params.id));
  if (!u) return res.status(404).json({ error: 'Not found' });
  const b = req.body || {};
  ['email', 'phone', 'address'].forEach((k) => { if (b[k] !== undefined) u[k] = String(b[k]); });
  if (u.id !== me(req)) return win(res, 'idor-edit-profile', pub(u));
  res.json(pub(u));
});

// [ma-profile] Присваиваем всё тело запроса
app.put('/api/profile', (req, res) => {
  const u = dbUser(req);
  if (!u) return res.status(404).json({ error: 'No such user' });
  const before = u.role;
  Object.assign(u, req.body || {});
  if (before !== 'admin' && u.role === 'admin') return win(res, 'ma-profile', { ...pub(u), note: 'Перелогиньтесь, чтобы получить новую сессию с ролью admin.' });
  res.json(pub(u));
});

/* ---------------- Заказы ---------------- */
app.get('/api/orders', (req, res) => res.json(orders.filter((o) => o.userId === me(req))));

// Современная версия — проверка есть
app.get('/api/v2/orders/:id', (req, res) => {
  const o = orders.find((x) => x.id === Number(req.params.id));
  if (!o) return res.status(404).json({ error: 'Not found' });
  if (o.userId !== me(req)) return res.status(403).json({ error: 'Forbidden' });
  res.json(o);
});

// [api-version] Устаревшая версия — проверки нет
app.get('/api/v1/orders/:id', (req, res) => {
  const o = orders.find((x) => x.id === Number(req.params.id));
  if (!o) return res.status(404).json({ error: 'Not found' });
  if (o.userId !== me(req)) return win(res, 'api-version', o);
  res.json(o);
});

// [idor-order-cancel]
app.post('/api/orders/:id/cancel', (req, res) => {
  const o = orders.find((x) => x.id === Number(req.params.id));
  if (!o) return res.status(404).json({ error: 'Not found' });
  o.status = 'cancelled';
  if (o.userId !== me(req)) return win(res, 'idor-order-cancel', o);
  res.json(o);
});

/* ---------------- Счета ---------------- */
// [idor-invoice]
app.get('/api/invoices/:id', (req, res) => {
  const inv = invoices.find((x) => x.id === Number(req.params.id));
  if (!inv) return res.status(404).json({ error: 'Not found' });
  if (inv.userId !== me(req)) return win(res, 'idor-invoice', inv);
  res.json(inv);
});

/* ---------------- Заметки ---------------- */
app.get('/api/notes', (req, res) => res.json(notes.filter((n) => n.userId === me(req))));
app.post('/api/notes', (req, res) => {
  const n = { id: nextNoteId++, userId: me(req), text: String((req.body || {}).text || '') };
  notes.push(n);
  res.json(n);
});
// [idor-note-delete]
app.delete('/api/notes/:id', (req, res) => {
  const i = notes.findIndex((x) => x.id === Number(req.params.id));
  if (i < 0) return res.status(404).json({ error: 'Not found' });
  const [n] = notes.splice(i, 1);
  if (n.userId !== me(req)) return win(res, 'idor-note-delete', { deleted: n });
  res.json({ deleted: n });
});

/* ---------------- Переводы ---------------- */
// [idor-transfer] 'from' берётся из тела запроса
app.post('/api/transfer', (req, res) => {
  const b = req.body || {};
  const from = users.find((u) => u.id === Number(b.from));
  const to = users.find((u) => u.id === Number(b.to));
  const amount = Number(b.amount);
  if (!from || !to || !(amount > 0)) return res.status(400).json({ error: 'Bad request' });
  if (from.balance < amount) return res.status(400).json({ error: 'Insufficient funds' });
  from.balance -= amount;
  to.balance += amount;
  const out = { ok: true, from: from.username, to: to.username, amount, yourBalance: (dbUser(req) || {}).balance };
  if (from.id !== me(req)) return win(res, 'idor-transfer', out);
  res.json(out);
});

/* ---------------- Пароль ---------------- */
// [idor-password] user_id берётся из тела запроса
app.post('/api/change-password', (req, res) => {
  const b = req.body || {};
  const target = users.find((u) => u.id === Number(b.user_id !== undefined ? b.user_id : me(req)));
  if (!target) return res.status(404).json({ error: 'Not found' });
  if (!b.new_password) return res.status(400).json({ error: 'new_password required' });
  target.password = String(b.new_password);
  if (target.id !== me(req)) return win(res, 'idor-password', { ok: true, changedFor: target.username });
  res.json({ ok: true });
});

/* ---------------- Сообщения (ref = base64(n)) ---------------- */
app.get('/api/messages', (req, res) => {
  res.json(messages.filter((m) => m.from === me(req) || m.to === me(req)).map((m) => ({ ref: b64(m.n), from: m.from, to: m.to })));
});
// [idor-base64]
app.get('/api/messages/:ref', (req, res) => {
  const m = messages.find((x) => String(x.n) === unb64(req.params.ref));
  if (!m) return res.status(404).json({ error: 'Not found' });
  if (m.from !== me(req) && m.to !== me(req)) return win(res, 'idor-base64', m);
  res.json(m);
});

/* ---------------- Отчёты (id = md5(userId)) ---------------- */
// [idor-md5]
app.get('/api/reports/:hash', (req, res) => {
  const u = users.find((x) => md5(x.id) === req.params.hash);
  if (!u) return res.status(404).json({ error: 'Not found' });
  const ord = orders.filter((o) => o.userId === u.id);
  const report = { owner: u.username, email: u.email, balance: u.balance, orders: ord.length, spent: ord.reduce((s, o) => s + o.amount, 0) };
  if (u.id !== me(req)) return win(res, 'idor-md5', report);
  res.json(report);
});

/* ---------------- Документы (uuid) ---------------- */
app.get('/api/documents', (req, res) => res.json(documents.filter((d) => d.userId === me(req)).map((d) => ({ uuid: d.uuid, title: d.title }))));
// [idor-uuid]
app.get('/api/documents/:uuid', (req, res) => {
  const d = documents.find((x) => x.uuid === req.params.uuid);
  if (!d) return res.status(404).json({ error: 'Not found' });
  if (d.userId !== me(req)) return win(res, 'idor-uuid', d);
  res.json(d);
});
// Публичные отзывы случайно раскрывают documentId
app.get('/api/public/reviews', (req, res) => res.json(reviews));

/* ---------------- Wishlist ---------------- */
// [idor-param] необязательный ?uid=
app.get('/api/wishlist', (req, res) => {
  const uid = req.query.uid !== undefined ? Number(req.query.uid) : me(req);
  const out = { uid, items: wishlists[uid] || [] };
  if (uid !== me(req)) return win(res, 'idor-param', out);
  res.json(out);
});

/* ---------------- Организации ---------------- */
// [idor-tenant]
app.get('/api/orgs/:id/members', (req, res) => {
  const org = orgs.find((o) => o.id === Number(req.params.id));
  if (!org) return res.status(404).json({ error: 'Not found' });
  const members = users.filter((u) => u.orgId === org.id).map((u) => ({ id: u.id, username: u.username, email: u.email, role: u.role }));
  const out = { org: org.name, billingToken: org.billingToken, members };
  const mine = (dbUser(req) || {}).orgId;
  if (org.id !== mine) return win(res, 'idor-tenant', out);
  res.json(out);
});

/* ---------------- Возвраты (многошаговый процесс) ---------------- */
app.get('/api/refunds', (req, res) => res.json(refunds.filter((r) => r.userId === me(req))));
app.post('/api/refunds', (req, res) => {
  const o = orders.find((x) => x.id === Number((req.body || {}).orderId));
  if (!o || o.userId !== me(req)) return res.status(404).json({ error: 'Order not found' });
  const r = { id: nextRefundId++, orderId: o.id, userId: me(req), amount: o.amount, status: 'pending' };
  refunds.push(r);
  res.json(r);
});
// [fla-refund] Одобрять должен админ, но роль не проверяется
app.post('/api/refunds/:id/approve', (req, res) => {
  const r = refunds.find((x) => x.id === Number(req.params.id));
  if (!r) return res.status(404).json({ error: 'Not found' });
  r.status = 'approved';
  const u = users.find((x) => x.id === r.userId);
  if (u) u.balance += r.amount;
  if (!isAdmin(req)) return win(res, 'fla-refund', r);
  res.json(r);
});

/* ---------------- Админский API ---------------- */
// [fla-admin-api] нет проверки роли вообще
app.get('/api/admin/users', (req, res) => {
  const all = users.map((u) => ({ ...pub(u), password: u.password }));
  if (!isAdmin(req)) return win(res, 'fla-admin-api', all);
  res.json(all);
});

// [bypass-referer] «защита» через заголовок Referer
app.get('/api/admin/stats', (req, res) => {
  const ref = req.headers.referer || '';
  if (!ref.includes('/admin')) return res.status(403).json({ error: 'Direct access forbidden' });
  const stats = { users: users.length, orders: orders.length, revenue: orders.reduce((s, o) => s + o.amount, 0), pendingRefunds: refunds.filter((r) => r.status === 'pending').length };
  if (!isAdmin(req)) return win(res, 'bypass-referer', stats);
  res.json(stats);
});

// [fla-cookie] админ определяется по неподписанной куке
app.get('/api/admin/dashboard', (req, res) => {
  if (!isAdmin(req)) return res.status(403).json({ error: 'Admins only' });
  const real = dbUser(req);
  const data = { welcome: 'Welcome to the admin dashboard', secrets: { dbPassword: 'pg_prod_Xk29!aZ', jwtKey: 'not-even-used-lol' } };
  if (!real || real.role !== 'admin') return win(res, 'fla-cookie', data);
  res.json(data);
});

// [fla-method] Проверка роли только для GET
app.use('/api/manage', (req, res, next) => {
  if (req.method === 'GET' && !isAdmin(req)) return res.status(403).json({ error: 'Admins only' });
  next();
});
app.get('/api/manage/users/:id', (req, res) => {
  const u = users.find((x) => x.id === Number(req.params.id));
  if (!u) return res.status(404).json({ error: 'Not found' });
  res.json(pub(u));
});
app.delete('/api/manage/users/:id', (req, res) => {
  const i = users.findIndex((x) => x.id === Number(req.params.id));
  if (i < 0) return res.status(404).json({ error: 'Not found' });
  const [u] = users.splice(i, 1);
  if (!isAdmin(req)) return win(res, 'fla-method', { deleted: u.username });
  res.json({ deleted: u.username });
});
app.put('/api/manage/users/:id/role', (req, res) => {
  const u = users.find((x) => x.id === Number(req.params.id));
  if (!u) return res.status(404).json({ error: 'Not found' });
  u.role = String((req.body || {}).role || 'user');
  if (!isAdmin(req)) return win(res, 'fla-method', { ...pub(u), note: 'Перелогиньтесь, чтобы получить сессию с новой ролью.' });
  res.json(pub(u));
});

// [param-admin]
app.get('/api/analytics', (req, res) => {
  if (req.query.admin === 'true') {
    const data = { scope: 'global', totalSales: orders.reduce((s, o) => s + o.amount, 0), orders: orders.length, users: users.length };
    if (!isAdmin(req)) return win(res, 'param-admin', data);
    return res.json(data);
  }
  const mine = orders.filter((o) => o.userId === me(req));
  res.json({ scope: 'own', orders: mine.length, spent: mine.reduce((s, o) => s + o.amount, 0) });
});

// [bypass-header] «только для внутренней сети» по X-Forwarded-For
app.get('/api/internal/config', (req, res) => {
  if (req.headers['x-forwarded-for'] !== '127.0.0.1') return res.status(403).json({ error: 'Internal network only' });
  win(res, 'bypass-header', { env: 'production', dbHost: '10.0.0.5', dbUser: 'shop', dbPass: 'S3cr3t-Pr0d-Pass' });
});

/* ---------------- Страницы /admin/* ---------------- */
app.get('/admin/panel', (req, res) => res.sendFile(path.join(__dirname, 'views', 'admin-panel.html')));

// [bypass-case] /admin/secrets закрыт фильтром, а /Admin/secrets — нет
app.get('/admin/secrets', (req, res) => {
  const data = { secrets: ['prod root password: R00t!Pr0d#2024', 'backup encryption key: 0xDEADBEEFCAFE'] };
  if (!isAdmin(req)) return win(res, 'bypass-case', data);
  res.json(data);
});

/* ---------------- Forced browsing ---------------- */
app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send('User-agent: *\nDisallow: /backup/\nDisallow: /admin/\n');
});
// [forced-browsing] без аутентификации
app.get('/backup/db.json', (req, res) => {
  win(res, 'forced-browsing', { dump: users.map((u) => ({ id: u.id, username: u.username, password: u.password, role: u.role })) });
});

/* ---------------- Lab ---------------- */
app.get('/api/lab/challenges', (req, res) => {
  res.json(CHALLENGES.map((c) => ({ ...c, solved: solved.has(c.id) })));
});
app.post('/api/lab/reset', (req, res) => { seed(); res.json({ ok: true, note: 'Данные сброшены. Куки нужно получить заново (login).' }); });
app.post('/api/lab/reset-progress', (req, res) => { solved.clear(); notifyClients(); res.json({ ok: true }); });
app.get('/api/lab/events', (req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 3000\n\n');
  sseClients.add(res);
  req.on('close', () => sseClients.delete(res));
});

/* ---------------- Static + errors ---------------- */
app.use(express.static(path.join(__dirname, 'public')));

app.use((err, req, res, next) => {
  res.status(400).json({ error: 'Bad request', detail: err.message });
});

app.listen(PORT, HOST, () => {
  console.log(`VulnShop запущен: http://${HOST === '0.0.0.0' ? '<IP-этого-ПК>' : HOST}:${PORT}`);
  if (HOST !== '127.0.0.1' && HOST !== 'localhost') console.log('ВНИМАНИЕ: порт открыт для локальной сети — используйте только в доверенной сети.');
  console.log('ВНИМАНИЕ: приложение намеренно уязвимо. Только для локального обучения!');
});
