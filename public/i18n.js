'use strict';
/* Переключатель языка RU/EN. Русский текст — ключ по умолчанию; английские переводы — в словаре EN.
   Подключается в <head>, до app.js. Выбор хранится в localStorage. */
(function () {
  var KEY = 'vulnshop-lang';
  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  var lang = saved() || ((navigator.language || 'ru').slice(0, 2) === 'ru' ? 'ru' : 'en');
  if (lang !== 'ru' && lang !== 'en') lang = 'ru';

  var EN = {
    // --- общее / навигация ---
    'Главная': 'Home', 'Заказы': 'Orders', 'Возвраты': 'Refunds', 'Кошелёк': 'Wallet',
    'Рабочее пространство': 'Workspace', 'Заметки': 'Notes', 'Сообщения': 'Messages', 'Документы': 'Documents', 'Команда': 'Team',
    'Магазин': 'Shop', 'Список желаний': 'Wishlist', 'Отзывы': 'Reviews', 'Настройки': 'Settings',
    'Администрирование': 'Administration', 'Админ-панель': 'Admin panel', 'Выйти': 'Log out',
    'Сервер недоступен': 'Server unavailable', 'Загрузка…': 'Loading…',
    'Ошибка {status}: {msg}': 'Error {status}: {msg}', 'что-то пошло не так': 'something went wrong',
    // --- вход / регистрация ---
    'Войдите в личный кабинет': 'Sign in to your account', 'Вход': 'Sign in', 'Регистрация': 'Sign up',
    'Логин': 'Username', 'Пароль': 'Password', 'Войти': 'Sign in', 'Создать аккаунт': 'Create account',
    'Тестовые аккаунты — в панели 🧪 Lab → «Аккаунты»': 'Test accounts — in the 🧪 Lab panel → "Accounts"',
    'Неверный логин или пароль': 'Invalid username or password', 'Ошибка регистрации': 'Registration error',
    'Аккаунт создан. Теперь войдите.': 'Account created. Now sign in.',
    // --- дашборд ---
    'Добрый день, {name}!': 'Hello, {name}!', 'Краткая сводка по вашему аккаунту': 'A quick summary of your account',
    'Баланс кошелька': 'Wallet balance', 'Заказов': 'Orders', 'Потрачено': 'Spent',
    'Последние заказы': 'Recent orders', 'Отчёт по аккаунту': 'Account report',
    'Сводный отчёт по вашим заказам и балансу.': 'A summary report of your orders and balance.',
    'Сформировать отчёт': 'Generate report',
    // --- заказы ---
    'Заказов пока нет': 'No orders yet', '№': '#', 'Товар': 'Item', 'Сумма': 'Amount', 'Статус': 'Status', 'Открыть': 'Open',
    'История ваших покупок': 'Your purchase history', '← Все заказы': '← All orders', 'Заказ #{id}': 'Order #{id}',
    'Счёт': 'Invoice', 'Запросить возврат': 'Request refund', 'Отменить заказ': 'Cancel order',
    'Отменить заказ #{id}?': 'Cancel order #{id}?', 'Заказ отменён': 'Order cancelled', 'Не удалось отменить': 'Could not cancel',
    'Заявка на возврат создана': 'Refund request created', 'Не удалось создать заявку': 'Could not create request',
    // --- возвраты ---
    'Заявки на возврат средств рассматривает администратор': 'Refund requests are reviewed by an administrator',
    'Заявок нет. Запросить возврат можно на странице заказа.': 'No requests. You can request a refund on the order page.',
    'Заказ': 'Order',
    // --- кошелёк ---
    'Переводы другим пользователям': 'Transfers to other users', 'Доступно': 'Available', 'Новый перевод': 'New transfer',
    'ID получателя': 'Recipient ID', 'Сумма, $': 'Amount, $', 'Отправить': 'Send', 'Перевод выполнен': 'Transfer completed',
    // --- заметки ---
    'Личные заметки': 'Personal notes', 'Новая заметка…': 'New note…', 'Добавить': 'Add', 'Нет заметок': 'No notes', 'Удалить': 'Delete',
    // --- сообщения ---
    'Личная переписка': 'Private messages', 'Сообщений нет': 'No messages', 'Направление': 'Direction', 'Собеседник': 'Correspondent',
    'Исходящее': 'Outgoing', 'Входящее': 'Incoming', 'Пользователь #{id}': 'User #{id}', 'Прочитать': 'Read', 'От #{a} → #{b}': 'From #{a} → #{b}',
    // --- документы ---
    'Ваши файлы': 'Your files', 'Документов нет': 'No documents',
    // --- команда ---
    'Вы не состоите в организации': 'You are not a member of an organization', 'Участники организации': 'Organization members',
    'ID': 'ID', 'Имя': 'Name', 'Роль': 'Role', 'Биллинг': 'Billing',
    // --- желания / отзывы ---
    'Товары, которые вы хотите купить': 'Items you want to buy', 'Список пуст': 'The list is empty',
    'Отзывы покупателей': 'Customer reviews', 'Публичные отзывы о магазине': 'Public reviews of the shop',
    // --- настройки ---
    'Профиль и безопасность': 'Profile and security', 'Профиль': 'Profile', 'Телефон': 'Phone', 'Адрес': 'Address', 'Сохранить': 'Save',
    'Профиль сохранён': 'Profile saved', 'Смена пароля': 'Change password', 'Новый пароль': 'New password',
    'Изменить пароль': 'Change password', 'Пароль изменён': 'Password changed', 'API-доступ': 'API access', 'API-ключ': 'API key',
    // --- лаборатория ---
    'Лаборатория': 'Laboratory', 'Закрыть': 'Close', 'Задания': 'Challenges', 'Последний запрос': 'Last request', 'Аккаунты': 'Accounts',
    '🏆 <b>Задание пройдено!</b>': '🏆 <b>Challenge solved!</b>',
    'Сбросить данные': 'Reset data', 'Сбросить прогресс': 'Reset progress',
    'Когда уязвимость сработает, в ответе будет поле <b>_flag</b>, а здесь появится ✔.': 'When the vulnerability fires, the response will contain a <b>_flag</b> field and a ✔ will appear here.',
    'Выполните любое действие в приложении — здесь появится запрос и ответ сервера (без заголовков; их смотрите в DevTools или Burp).': 'Perform any action in the app — the request and the server response will appear here (without headers; see DevTools or Burp for those).',
    'Запрос': 'Request', 'Ответ — HTTP {status}': 'Response — HTTP {status}', 'Тестовые аккаунты': 'Test accounts',
    'Рекомендуем атаковать из-под <b>alice</b>. Мониторьте трафик через Burp Suite или DevTools → Network. Инструкции — в README.md.': 'We recommend attacking as <b>alice</b>. Monitor traffic with Burp Suite or DevTools → Network. Instructions are in README.md.',
    'Данные сброшены. Войдите заново.': 'Data reset. Please sign in again.',
    // --- админ-панель ---
    'Админ-панель — управление': 'Admin panel',
    '← В магазин': '← Back to shop', 'Обзор': 'Overview', 'Управление магазином': 'Shop management', 'Пользователи': 'Users',
    'Пользователей': 'Users', 'Выручка': 'Revenue', 'Возвратов в ожидании': 'Pending refunds', 'Баланс': 'Balance',
    'VulnShop — Админ-панель': 'VulnShop — Admin panel',
    // --- переключатель темы ---
    'Включить дневной режим': 'Switch to light mode', 'Включить ночной режим': 'Switch to dark mode',
    'Сменить язык': 'Change language'
  };

  // Задания лаборатории приходят с сервера на русском; английские версии — здесь, по id.
  var CH_EN = {
    'idor-profile': ['Someone else\'s profile', 'Open your profile and look at how the user is requested.'],
    'idor-edit-profile': ['Edit someone else\'s profile (write IDOR)', 'Reading is not everything. Which methods does the user endpoint accept?'],
    'idor-invoice': ['Someone else\'s invoice', 'Invoice numbers are sequential.'],
    'idor-note-delete': ['Delete someone else\'s note', 'DELETE must check the owner too.'],
    'idor-order-cancel': ['Cancel someone else\'s order', 'An action on an order, not just viewing it.'],
    'idor-transfer': ['Transfer from someone else\'s account', 'Who decides which account the money is taken from? Intercept the request.'],
    'idor-password': ['Change another user\'s password', 'Look at the password-change request body. What is missing from it?'],
    'idor-base64': ['Encoded ID (base64)', 'The message link looks random. Is it?'],
    'idor-md5': ['Hashed ID (md5)', 'A hash of something very predictable. Compute it yourself.'],
    'idor-uuid': ['UUID leaked elsewhere', 'A UUID can\'t be guessed — but it can be found. Where does the app publicly show other people\'s data?'],
    'idor-param': ['ID in a query parameter', 'Some endpoints accept an optional parameter that is not in the UI.'],
    'idor-tenant': ['Cross-organization access (cross-tenant)', 'Your user\'s organization is not the only one.'],
    'fla-admin-api': ['Admin API without a role check', 'The link is hidden in the UI, but does the server check it? Look at the logic.'],
    'fla-method': ['HTTP method bypass', 'GET is blocked. What about the other methods on this path?'],
    'fla-cookie': ['Forged session cookie', 'Decode the session cookie. Is it signed?'],
    'ma-profile': ['Mass assignment in the profile', 'What happens if you send an extra field in PUT /api/profile?'],
    'ma-register': ['Mass assignment on registration', 'Registration builds the user object from your JSON.'],
    'bypass-header': ['Trusting a header (internal only)', 'The service is "internal network only". How does it decide you are inside?'],
    'bypass-referer': ['Access control by Referer', 'Where you came from does not tell who you are.'],
    'bypass-case': ['Path filter bypass (case)', '/admin is blocked by a filter. Look for secrets near /admin/…'],
    'api-version': ['Old API version', 'The UI uses /api/v2/. What was there before?'],
    'fla-refund': ['Approve a refund without admin rights', 'A multi-step process: who is allowed to perform the last step?'],
    'param-admin': ['Admin mode via a parameter', 'Analytics may show more if you "ask" for it.'],
    'forced-browsing': ['Forced browsing (forgotten files)', 'What does robots.txt ask not to index?']
  };

  function t(key, vars) {
    var s = lang === 'en' && Object.prototype.hasOwnProperty.call(EN, key) ? EN[key] : key;
    if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] === undefined ? m : vars[k]; });
    return s;
  }
  // Название/подсказка задания на текущем языке
  function chText(c) {
    if (lang === 'en' && CH_EN[c.id]) return { title: CH_EN[c.id][0], hint: CH_EN[c.id][1] };
    return { title: c.title, hint: c.hint };
  }

  window.t = t;
  window.chText = chText;
  window.getLang = function () { return lang; };

  function applyStatic() {
    document.documentElement.setAttribute('lang', lang);
    var b = document.getElementById('langBtn');
    if (b) { b.textContent = lang === 'ru' ? 'EN' : 'RU'; b.title = t('Сменить язык'); }
    // статические элементы страницы: data-i18n="Русский ключ"
    var els = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < els.length; i++) els[i].textContent = t(els[i].getAttribute('data-i18n'));
    var tt = document.querySelector('title[data-i18n]');
    if (tt) document.title = t(tt.getAttribute('data-i18n'));
  }
  window.setLang = function (l) {
    lang = l === 'en' ? 'en' : 'ru';
    try { localStorage.setItem(KEY, lang); } catch (e) { /* ignore */ }
    applyStatic();
    if (typeof window.onLangChange === 'function') window.onLangChange();
    if (window.applyTheme) window.applyTheme(); // обновить подсказку кнопки темы
  };
  window.toggleLang = function () { window.setLang(lang === 'ru' ? 'en' : 'ru'); };

  document.addEventListener('DOMContentLoaded', function () {
    var b = document.createElement('button');
    b.id = 'langBtn';
    b.type = 'button';
    b.onclick = window.toggleLang;
    document.body.appendChild(b);
    applyStatic();
  });
})();
