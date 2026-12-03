'use strict';
/* Переключатель дневной/ночной темы. Подключается в <head>, чтобы тема применялась до отрисовки (без мигания). */
(function () {
  var KEY = 'vulnshop-theme';
  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function initial() {
    return saved() || (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  }
  function apply(t) {
    document.documentElement.setAttribute('data-theme', t);
    var b = document.getElementById('themeBtn');
    if (b) {
      b.textContent = t === 'dark' ? '☀️' : '🌙';
      b.title = t === 'dark' ? 'Включить дневной режим' : 'Включить ночной режим';
    }
  }
  apply(initial());
  window.toggleTheme = function () {
    var t = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(KEY, t); } catch (e) { /* ignore */ }
    apply(t);
  };
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.createElement('button');
    b.id = 'themeBtn';
    b.type = 'button';
    b.onclick = window.toggleTheme;
    document.body.appendChild(b);
    apply(document.documentElement.getAttribute('data-theme'));
  });
})();
