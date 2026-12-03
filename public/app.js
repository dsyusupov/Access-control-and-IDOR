'use strict';
/* Фронтенд VulnShop. Вся «уязвимость» — на сервере; здесь обычное клиентское приложение. */
let ME = null;
let LAST = null;
let CH = [];
let labTabName = 'ch';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => '$' + Number(n || 0).toLocaleString('en-US');

/* ---------- API ---------- */
async function api(method, url, body, quiet) {
  const opt = { method, headers: {} };
  if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
  let r;
  try { r = await fetch(url, opt); } catch (e) { toast('Сервер недоступен', 'errt'); throw e; }
  const text = await r.text();
  let data; try { data = JSON.parse(text); } catch (e) { data = text; }
  if (!quiet) {
    LAST = { method, url, body, status: r.status, data };
    if (labTabName === 'last') renderLab();
    if (data && data._flag) onFlag(data._flag);
  }
  return { ok: r.ok, status: r.status, data };
}

async function loadMe() {
  const r = await api('GET', '/api/me', undefined, true);
  ME = r.ok ? r.data : null;
}
let announced = null; // id заданий, о которых уже показано уведомление
async function loadChallenges() {
  const r = await api('GET', '/api/lab/challenges', undefined, true);
  if (!r.ok || !Array.isArray(r.data)) return;
  CH = r.data;
  const solvedIds = CH.filter((c) => c.solved).map((c) => c.id);
  const cnt = $('#labCnt');
  const label = solvedIds.length + '/' + CH.length;
  if (cnt.textContent !== label) {
    cnt.textContent = label;
    const b = $('#labBtn');
    b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse');
  }
  if (announced === null) announced = new Set(solvedIds); // первая загрузка: не спамим старыми
  else {
    // задания, решённые вне страницы (Burp, curl) — тоже уведомляем
    CH.filter((c) => c.solved && !announced.has(c.id)).forEach((c) => announce(c));
    announced = new Set([...announced].filter((id) => solvedIds.includes(id))); // после сброса прогресса
  }
  if (labTabName === 'ch') renderLab();
}
const FLAGS = {};
function announce(c) {
  const flag = FLAGS[c.id];
  announced.add(c.id);
  const done = CH.filter((x) => x.solved).length;
  toast('🏆 <b>Задание пройдено!</b><br>' + esc(c.title) + '<br><span class="acc">' + esc(c.cat) + ' · ' + done + '/' + CH.length + '</span>' +
    (flag ? '<br><span class="mono">' + esc(flag) + '</span>' : ''), 'flagt');
}
// SSE: сервер сам сообщает об изменении прогресса (вместо постоянного опроса)
const es = new EventSource('/api/lab/events');
es.addEventListener('update', () => loadChallenges());
es.onopen = () => loadChallenges(); // после переподключения (например, перезапуска сервера) синхронизируемся

/* ---------- Toasts ---------- */
function toast(msg, cls) {
  const t = document.createElement('div');
  t.className = 'toast ' + (cls || '');
  t.innerHTML = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => t.remove(), cls === 'flagt' ? 9000 : 3500);
}
async function onFlag(flag) {
  const id = flag.slice(5, flag.lastIndexOf('_'));
  FLAGS[id] = flag; // loadChallenges покажет уведомление уже с флагом
  await loadChallenges();
}

/* ---------- Layout ---------- */
const NAV = [
  ['dashboard', '🏠', 'Главная'],
  ['orders', '📦', 'Заказы'],
  ['refunds', '↩️', 'Возвраты'],
  ['wallet', '💳', 'Кошелёк'],
  ['_', 'Рабочее пространство'],
  ['notes', '📝', 'Заметки'],
  ['messages', '✉️', 'Сообщения'],
  ['documents', '📄', 'Документы'],
  ['team', '👥', 'Команда'],
  ['_', 'Магазин'],
  ['wishlist', '⭐', 'Список желаний'],
  ['reviews', '💬', 'Отзывы'],
  ['settings', '⚙️', 'Настройки'],
];

function shell(page, inner) {
  const links = NAV.map((n) => n[0] === '_'
    ? '<div class="sep">' + n[1] + '</div>'
    : '<a href="#/' + n[0] + '" class="' + (page === n[0] ? 'active' : '') + '">' + n[1] + ' ' + n[2] + '</a>').join('');
  const admin = ME && ME.role === 'admin' ? '<div class="sep">Администрирование</div><a href="/admin/panel">🛡️ Админ-панель</a>' : '';
  $('#root').innerHTML =
    '<div class="app"><aside class="sidebar"><div class="brand">🛒 VulnShop</div><nav class="nav">' + links + admin + '</nav>' +
    '<div class="userbox"><div class="nm">' + esc(ME.username) + '</div><div class="rl">' + esc(ME.email) + '</div>' +
    '<button class="btn sec sm" onclick="logout()">Выйти</button></div></aside>' +
    '<main class="content" id="view">' + inner + '</main></div>';
}
const err = (r) => '<div class="alert err">Ошибка ' + r.status + ': ' + esc((r.data && r.data.error) || 'что-то пошло не так') + '</div>';
const empty = (t) => '<div class="empty">' + t + '</div>';

/* ---------- Auth ---------- */
function loginView(msg, tab) {
  tab = tab || 'in';
  $('#root').innerHTML =
    '<div class="center"><div class="card login"><h1>🛒 VulnShop</h1><p class="sub" style="text-align:center">Войдите в личный кабинет</p>' +
    '<div class="tabs"><button class="' + (tab === 'in' ? 'on' : '') + '" onclick="loginView(null,\'in\')">Вход</button><button class="' + (tab === 'up' ? 'on' : '') + '" onclick="loginView(null,\'up\')">Регистрация</button></div>' +
    (msg ? '<div class="alert ' + (msg.ok ? 'ok' : 'err') + '">' + esc(msg.t) + '</div>' : '') +
    (tab === 'in'
      ? '<form onsubmit="return doLogin(event)"><div class="fld"><label>Логин</label><input type="text" id="u" autocomplete="username"></div><div class="fld"><label>Пароль</label><input type="password" id="p" autocomplete="current-password"></div><button class="btn" style="width:100%">Войти</button></form>'
      : '<form onsubmit="return doRegister(event)"><div class="fld"><label>Логин</label><input type="text" id="u"></div><div class="fld"><label>Email</label><input type="email" id="e"></div><div class="fld"><label>Пароль</label><input type="password" id="p"></div><button class="btn" style="width:100%">Создать аккаунт</button></form>') +
    '<p class="mut" style="text-align:center;margin:14px 0 0;font-size:12px">Тестовые аккаунты — в панели 🧪 Lab → «Аккаунты»</p></div></div>';
}
async function doLogin(e) {
  e.preventDefault();
  const r = await api('POST', '/api/login', { username: $('#u').value, password: $('#p').value });
  if (!r.ok) return loginView({ ok: false, t: 'Неверный логин или пароль' }), false;
  location.hash = '#/dashboard';
  await boot();
  return false;
}
async function doRegister(e) {
  e.preventDefault();
  const r = await api('POST', '/api/register', { username: $('#u').value, email: $('#e').value, password: $('#p').value });
  if (!r.ok) loginView({ ok: false, t: (r.data && r.data.error) || 'Ошибка регистрации' }, 'up');
  else loginView({ ok: true, t: 'Аккаунт создан. Теперь войдите.' }, 'in');
  return false;
}
async function logout() { await api('POST', '/api/logout'); ME = null; location.hash = ''; loginView(); }

/* ---------- Router ---------- */
async function route() {
  const h = location.hash.replace(/^#\//, '') || 'dashboard';
  const [page, arg] = h.split('/');
  await loadMe();
  if (!ME) return loginView();
  const views = { dashboard: vDashboard, orders: vOrders, refunds: vRefunds, wallet: vWallet, notes: vNotes, messages: vMessages, documents: vDocuments, team: vTeam, wishlist: vWishlist, reviews: vReviews, settings: vSettings };
  const fn = views[page] || vDashboard;
  shell(page, '<p class="mut">Загрузка…</p>');
  await fn(arg);
}
window.addEventListener('hashchange', route);

/* ---------- Views ---------- */
function view(html) { $('#view').innerHTML = html; }

async function vDashboard() {
  const [a, o] = await Promise.all([api('GET', '/api/analytics'), api('GET', '/api/orders')]);
  const orders = o.ok ? o.data : [];
  view('<h1>Добрый день, ' + esc(ME.username) + '!</h1><p class="sub">Краткая сводка по вашему аккаунту</p>' +
    '<div class="stats"><div class="stat"><div class="l">Баланс кошелька</div><div class="v">' + money(ME.balance) + '</div></div>' +
    '<div class="stat"><div class="l">Заказов</div><div class="v">' + (a.ok ? a.data.orders : '—') + '</div></div>' +
    '<div class="stat"><div class="l">Потрачено</div><div class="v">' + (a.ok ? money(a.data.spent) : '—') + '</div></div></div>' +
    '<div class="card"><h2>Последние заказы</h2>' + ordersTable(orders.slice(-3).reverse()) + '</div>' +
    '<div class="card"><h2>Отчёт по аккаунту</h2><p class="mut">Сводный отчёт по вашим заказам и балансу.</p><button class="btn sec" onclick="showReport()">Сформировать отчёт</button><div id="report"></div></div>');
}
async function showReport() {
  const r = await api('GET', '/api/reports/' + ME.reportId);
  $('#report').innerHTML = r.ok ? '<div class="kv" style="margin-top:14px">' + Object.keys(r.data).filter((k) => k !== '_flag').map((k) => '<div>' + esc(k) + '</div><div>' + esc(r.data[k]) + '</div>').join('') + '</div>' : err(r);
}

function ordersTable(list) {
  if (!list.length) return empty('Заказов пока нет');
  return '<table><tr><th>№</th><th>Товар</th><th>Сумма</th><th>Статус</th><th></th></tr>' +
    list.map((o) => '<tr><td>#' + o.id + '</td><td>' + esc(o.item) + '</td><td>' + money(o.amount) + '</td><td><span class="badge ' + esc(o.status) + '">' + esc(o.status) + '</span></td><td><a href="#/orders/' + o.id + '">Открыть</a></td></tr>').join('') + '</table>';
}
async function vOrders(id) {
  if (id) return vOrder(id);
  const r = await api('GET', '/api/orders');
  view('<h1>Заказы</h1><p class="sub">История ваших покупок</p><div class="card">' + (r.ok ? ordersTable(r.data) : err(r)) + '</div>');
}
async function vOrder(id) {
  const r = await api('GET', '/api/v2/orders/' + encodeURIComponent(id));
  if (!r.ok) return view('<p><a href="#/orders">← Все заказы</a></p>' + err(r));
  const o = r.data;
  view('<p><a href="#/orders">← Все заказы</a></p><h1>Заказ #' + o.id + '</h1><p class="sub">' + esc(o.item) + '</p>' +
    '<div class="card"><div class="kv"><div>Товар</div><div>' + esc(o.item) + '</div><div>Сумма</div><div>' + money(o.amount) + '</div><div>Статус</div><div><span class="badge ' + esc(o.status) + '">' + esc(o.status) + '</span></div></div>' +
    '<div style="margin-top:16px;display:flex;gap:8px"><button class="btn sec" onclick="showInvoice(' + o.id + ')">Счёт</button>' +
    '<button class="btn sec" onclick="reqRefund(' + o.id + ')">Запросить возврат</button><button class="btn danger" onclick="cancelOrder(' + o.id + ')">Отменить заказ</button></div><div id="inv"></div></div>');
}
async function showInvoice(id) {
  const r = await api('GET', '/api/invoices/' + id);
  $('#inv').innerHTML = r.ok ? '<pre class="doc">' + esc(r.data.text) + '</pre>' : err(r);
}
async function cancelOrder(id) {
  if (!confirm('Отменить заказ #' + id + '?')) return;
  const r = await api('POST', '/api/orders/' + id + '/cancel');
  if (r.ok) { toast('Заказ отменён'); vOrder(id); } else toast('Не удалось отменить', 'errt');
}
async function reqRefund(id) {
  const r = await api('POST', '/api/refunds', { orderId: id });
  if (r.ok) { toast('Заявка на возврат создана'); location.hash = '#/refunds'; } else toast('Не удалось создать заявку', 'errt');
}

async function vRefunds() {
  const r = await api('GET', '/api/refunds');
  const rows = r.ok ? r.data : [];
  view('<h1>Возвраты</h1><p class="sub">Заявки на возврат средств рассматривает администратор</p><div class="card">' +
    (!rows.length ? empty('Заявок нет. Запросить возврат можно на странице заказа.') :
      '<table><tr><th>№</th><th>Заказ</th><th>Сумма</th><th>Статус</th></tr>' + rows.map((x) => '<tr><td>#' + x.id + '</td><td><a href="#/orders/' + x.orderId + '">#' + x.orderId + '</a></td><td>' + money(x.amount) + '</td><td><span class="badge ' + esc(x.status) + '">' + esc(x.status) + '</span></td></tr>').join('') + '</table>') + '</div>');
}

async function vWallet() {
  view('<h1>Кошелёк</h1><p class="sub">Переводы другим пользователям</p>' +
    '<div class="stats"><div class="stat"><div class="l">Доступно</div><div class="v">' + money(ME.balance) + '</div></div></div>' +
    '<div class="card"><h2>Новый перевод</h2><div id="tmsg"></div><form onsubmit="return doTransfer(event)"><div class="row"><div class="fld"><label>ID получателя</label><input type="number" id="to" min="1" required></div><div class="fld"><label>Сумма, $</label><input type="number" id="amt" min="1" required></div></div><button class="btn">Отправить</button></form></div>');
}
async function doTransfer(e) {
  e.preventDefault();
  const r = await api('POST', '/api/transfer', { from: ME.id, to: Number($('#to').value), amount: Number($('#amt').value) });
  if (r.ok) { toast('Перевод выполнен'); await loadMe(); vWallet(); } else $('#tmsg').innerHTML = err(r);
  return false;
}

async function vNotes() {
  const r = await api('GET', '/api/notes');
  const rows = r.ok ? r.data : [];
  view('<h1>Заметки</h1><p class="sub">Личные заметки</p><div class="card"><form onsubmit="return addNote(event)" class="row"><input type="text" id="nt" placeholder="Новая заметка…" required><button class="btn" style="flex:0 0 auto">Добавить</button></form></div>' +
    '<div class="card">' + (!rows.length ? empty('Нет заметок') : '<table>' + rows.map((n) => '<tr><td>' + esc(n.text) + '</td><td style="width:90px"><button class="btn sm sec" onclick="delNote(' + n.id + ')">Удалить</button></td></tr>').join('') + '</table>') + '</div>');
}
async function addNote(e) { e.preventDefault(); await api('POST', '/api/notes', { text: $('#nt').value }); vNotes(); return false; }
async function delNote(id) { await api('DELETE', '/api/notes/' + id); vNotes(); }

async function vMessages() {
  const r = await api('GET', '/api/messages');
  const rows = r.ok ? r.data : [];
  view('<h1>Сообщения</h1><p class="sub">Личная переписка</p><div class="card">' + (!rows.length ? empty('Сообщений нет') :
    '<table><tr><th>Направление</th><th>Собеседник</th><th></th></tr>' + rows.map((m) => {
      const out = m.from === ME.id;
      return '<tr><td>' + (out ? 'Исходящее' : 'Входящее') + '</td><td>Пользователь #' + (out ? m.to : m.from) + '</td><td><a href="javascript:void 0" onclick="openMsg(\'' + esc(m.ref) + '\')">Прочитать</a></td></tr>';
    }).join('') + '</table>') + '<div id="msg"></div></div>');
}
async function openMsg(ref) {
  const r = await api('GET', '/api/messages/' + encodeURIComponent(ref));
  $('#msg').innerHTML = r.ok ? '<pre class="doc">От #' + r.data.from + ' → #' + r.data.to + '\n\n' + esc(r.data.text) + '</pre>' : err(r);
}

async function vDocuments() {
  const r = await api('GET', '/api/documents');
  const rows = r.ok ? r.data : [];
  view('<h1>Документы</h1><p class="sub">Ваши файлы</p><div class="card">' + (!rows.length ? empty('Документов нет') :
    '<table>' + rows.map((d) => '<tr><td>📄 ' + esc(d.title) + '</td><td style="width:100px"><a href="javascript:void 0" onclick="openDoc(\'' + esc(d.uuid) + '\')">Открыть</a></td></tr>').join('') + '</table>') + '<div id="doc"></div></div>');
}
async function openDoc(uuid) {
  const r = await api('GET', '/api/documents/' + encodeURIComponent(uuid));
  $('#doc').innerHTML = r.ok ? '<pre class="doc"><b>' + esc(r.data.title) + '</b>\n\n' + esc(r.data.content) + '</pre>' : err(r);
}

async function vTeam() {
  if (!ME.orgId) return view('<h1>Команда</h1>' + empty('Вы не состоите в организации'));
  const r = await api('GET', '/api/orgs/' + ME.orgId + '/members');
  if (!r.ok) return view('<h1>Команда</h1>' + err(r));
  const d = r.data;
  view('<h1>' + esc(d.org) + '</h1><p class="sub">Участники организации</p><div class="card"><table><tr><th>ID</th><th>Имя</th><th>Email</th><th>Роль</th></tr>' +
    d.members.map((m) => '<tr><td>' + m.id + '</td><td>' + esc(m.username) + '</td><td>' + esc(m.email) + '</td><td><span class="badge ' + (m.role === 'admin' ? 'admin' : '') + '">' + esc(m.role) + '</span></td></tr>').join('') +
    '</table></div><div class="card"><h2>Биллинг</h2><div class="kv"><div>Billing token</div><div class="mono">' + esc(d.billingToken) + '</div></div></div>');
}

async function vWishlist() {
  const r = await api('GET', '/api/wishlist');
  const items = r.ok ? r.data.items : [];
  view('<h1>Список желаний</h1><p class="sub">Товары, которые вы хотите купить</p><div class="card">' + (!items.length ? empty('Список пуст') : '<table>' + items.map((i) => '<tr><td>⭐ ' + esc(i) + '</td></tr>').join('') + '</table>') + '</div>');
}

async function vReviews() {
  const r = await api('GET', '/api/public/reviews');
  const rows = r.ok ? r.data : [];
  view('<h1>Отзывы покупателей</h1><p class="sub">Публичные отзывы о магазине</p><div class="card">' +
    rows.map((x) => '<div class="review"><b>' + esc(x.author) + '</b> <span class="stars">★★★★★</span><div>' + esc(x.text) + '</div></div>').join('') + '</div>');
}

async function vSettings() {
  const r = await api('GET', '/api/users/' + ME.id);
  const u = r.ok ? r.data : ME;
  view('<h1>Настройки</h1><p class="sub">Профиль и безопасность</p>' +
    '<div class="card"><h2>Профиль</h2><div id="smsg"></div><form onsubmit="return saveProfile(event)">' +
    '<div class="fld"><label>Email</label><input type="email" id="se" value="' + esc(u.email) + '"></div>' +
    '<div class="row"><div class="fld"><label>Телефон</label><input type="text" id="sp" value="' + esc(u.phone) + '"></div><div class="fld"><label>Адрес</label><input type="text" id="sa" value="' + esc(u.address) + '"></div></div>' +
    '<button class="btn">Сохранить</button></form></div>' +
    '<div class="card"><h2>Смена пароля</h2><div id="pmsg"></div><form onsubmit="return savePass(event)"><div class="fld"><label>Новый пароль</label><input type="password" id="np" required></div><button class="btn">Изменить пароль</button></form></div>' +
    '<div class="card"><h2>API-доступ</h2><div class="kv"><div>API-ключ</div><div class="mono">' + esc(u.apiKey) + '</div></div></div>');
}
async function saveProfile(e) {
  e.preventDefault();
  const r = await api('PUT', '/api/profile', { email: $('#se').value, phone: $('#sp').value, address: $('#sa').value });
  $('#smsg').innerHTML = r.ok ? '<div class="alert ok">Профиль сохранён</div>' : err(r);
  return false;
}
async function savePass(e) {
  e.preventDefault();
  const r = await api('POST', '/api/change-password', { new_password: $('#np').value });
  $('#pmsg').innerHTML = r.ok ? '<div class="alert ok">Пароль изменён</div>' : err(r);
  return false;
}

/* ---------- Lab drawer ---------- */
function toggleLab() { $('#lab').classList.toggle('open'); if ($('#lab').classList.contains('open')) { loadChallenges(); } }
function labTab(t) {
  labTabName = t;
  ['ch', 'last', 'info'].forEach((x) => $('#tb-' + x).classList.toggle('on', x === t));
  renderLab();
}
function renderLab() {
  const b = $('#labBody');
  if (labTabName === 'ch') {
    const cats = {};
    CH.forEach((c) => { (cats[c.cat] = cats[c.cat] || []).push(c); });
    b.innerHTML = '<div style="margin-bottom:12px"><button class="btn sm sec" onclick="resetData()">Сбросить данные</button> <button class="btn sm sec" onclick="resetProgress()">Сбросить прогресс</button></div>' +
      '<div class="acc">Когда уязвимость сработает, в ответе будет поле <b>_flag</b>, а здесь появится ✔.</div>' +
      Object.keys(cats).map((k) => '<div class="cat">' + esc(k) + ' (' + cats[k].filter((c) => c.solved).length + '/' + cats[k].length + ')</div>' +
        cats[k].map((c) => '<details><summary><span class="' + (c.solved ? 'ok' : '') + '">' + (c.solved ? '✔' : '○') + '</span> ' + esc(c.title) + ' <span class="acc">' + '★'.repeat(c.diff) + '</span></summary><div class="hint">' + esc(c.hint) + '</div></details>').join('')).join('');
  } else if (labTabName === 'last') {
    if (!LAST) { b.innerHTML = '<p class="acc">Выполните любое действие в приложении — здесь появится запрос и ответ сервера (без заголовков; их смотрите в DevTools или Burp).</p>'; return; }
    let resp = typeof LAST.data === 'string' ? LAST.data : JSON.stringify(LAST.data, null, 2);
    resp = esc(resp).replace(/(&quot;_flag&quot;: &quot;)(FLAG\{[^&]+\})/g, '$1<span class="flag">$2</span>');
    b.innerHTML = '<h4>Запрос</h4><pre>' + esc(LAST.method + ' ' + LAST.url) + (LAST.body !== undefined ? '\n\n' + esc(JSON.stringify(LAST.body, null, 2)) : '') + '</pre><h4>Ответ — HTTP ' + LAST.status + '</h4><pre>' + resp + '</pre>';
  } else {
    b.innerHTML = '<h4>Тестовые аккаунты</h4><pre>alice / alice123  (user, Acme Corp)\nbob   / bob123    (user, Globex Inc)\ncarol / carol123  (user, Globex Inc)\nadmin / admin123  (admin)</pre>' +
      '<p class="acc">Рекомендуем атаковать из-под <b>alice</b>. Мониторьте трафик через Burp Suite или DevTools → Network. Инструкции — в README.md.</p>';
  }
}
async function resetData() { await api('POST', '/api/lab/reset', undefined, true); toast('Данные сброшены. Войдите заново.'); ME = null; location.hash = ''; loginView(); }
async function resetProgress() { await api('POST', '/api/lab/reset-progress', undefined, true); loadChallenges(); }

/* ---------- Boot ---------- */
async function boot() { await route(); await loadChallenges(); }
boot();
