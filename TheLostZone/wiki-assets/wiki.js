// The Lost Zone wiki: language memory, table sort/filter, page search. Progressive enhancement: every page reads fine without it.
(function () {
  'use strict';
  var KEY = 'tlz_lang';
  var lang = document.documentElement.lang || 'en';
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  function norm(s) { return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i'); }
  var coll = (window.Intl && Intl.Collator) ? new Intl.Collator(lang, { numeric: true, sensitivity: 'base' }) : null;

  // ---- language picker: remember the choice
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-code]');
    if (a) set(a.getAttribute('data-code'));
  });
  set(lang);

  // ---- tables
  function cellVal(td) {
    var v = td.getAttribute('data-v');
    if (v !== null && v !== '' && !isNaN(+v)) return { n: +v };
    return { s: v !== null ? v : td.textContent.trim() };
  }
  function sortTable(table, col, th) {
    var tb = table.tBodies[0];
    var dir = th.getAttribute('aria-sort') === 'ascending' ? -1 : 1;
    var heads = table.tHead.rows[0].cells;
    for (var i = 0; i < heads.length; i++) heads[i].removeAttribute('aria-sort');
    th.setAttribute('aria-sort', dir === 1 ? 'ascending' : 'descending');
    var rows = Array.prototype.slice.call(tb.rows);
    rows.sort(function (a, b) {
      var x = cellVal(a.cells[col]), y = cellVal(b.cells[col]);
      if (x.n !== undefined && y.n !== undefined) return (x.n - y.n) * dir;
      var xs = x.s !== undefined ? x.s : String(x.n), ys = y.s !== undefined ? y.s : String(y.n);
      return (coll ? coll.compare(xs, ys) : xs < ys ? -1 : xs > ys ? 1 : 0) * dir;
    });
    for (var j = 0; j < rows.length; j++) tb.appendChild(rows[j]);
  }
  function setupTable(table) {
    var head = table.tHead && table.tHead.rows[0];
    if (!head) return;
    if (table.classList.contains('sort')) {
      Array.prototype.forEach.call(head.cells, function (th, i) {
        th.tabIndex = 0;
        th.setAttribute('role', 'columnheader');
        th.addEventListener('click', function () { sortTable(table, i, th); });
        th.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sortTable(table, i, th); } });
      });
    }
    if (table.getAttribute('data-filter')) {
      var bar = document.createElement('div');
      bar.className = 'tf';
      var inp = document.createElement('input');
      inp.type = 'search';
      inp.placeholder = document.body.getAttribute('data-filter-ph') || '⌕';
      inp.setAttribute('aria-label', inp.placeholder);
      bar.appendChild(inp);
      var selects = [];
      Array.prototype.forEach.call(head.cells, function (th, i) {
        if (!th.hasAttribute('data-f')) return;
        var vals = {};
        Array.prototype.forEach.call(table.tBodies[0].rows, function (r) { var t = r.cells[i].textContent.trim(); if (t) vals[t] = 1; });
        var keys = Object.keys(vals).sort(coll ? coll.compare : undefined);
        if (keys.length < 2) return;
        var s = document.createElement('select');
        s.setAttribute('aria-label', th.textContent);
        var o = document.createElement('option'); o.value = ''; o.textContent = th.textContent + ': ' + (document.body.getAttribute('data-all') || '*'); s.appendChild(o);
        keys.forEach(function (k) { var op = document.createElement('option'); op.value = k; op.textContent = k; s.appendChild(op); });
        s.addEventListener('change', apply);
        selects.push([i, s]);
        bar.appendChild(s);
      });
      var cnt = document.createElement('span'); cnt.className = 'cnt'; bar.appendChild(cnt);
      var wrap = table.parentNode;
      wrap.parentNode.insertBefore(bar, wrap);
      inp.addEventListener('input', apply);
      function apply() {
        var q = norm(inp.value.trim()), shown = 0, rows = table.tBodies[0].rows;
        for (var r = 0; r < rows.length; r++) {
          var ok = !q || norm(rows[r].textContent).indexOf(q) >= 0;
          for (var k = 0; k < selects.length && ok; k++) { var v = selects[k][1].value; if (v && rows[r].cells[selects[k][0]].textContent.trim() !== v) ok = false; }
          rows[r].hidden = !ok; if (ok) shown++;
        }
        cnt.textContent = shown + ' / ' + rows.length;
      }
      apply();
    }
  }

  // ---- search (index loaded on first focus)
  var idx = null, loading = null;
  function load(url) {
    if (idx) return Promise.resolve(idx);
    if (!loading) loading = fetch(url).then(function (r) { return r.json(); }).then(function (j) {
      idx = j.map(function (e) { return { t: e[0], ty: e[1], s: e[2], k: norm(e[0] + ' ' + e[3]) }; });
      return idx;
    });
    return loading;
  }
  function setupSearch(form) {
    var inp = form.querySelector('input[type=search]'), box = form.querySelector('.sr');
    if (!inp || !box || !window.fetch) return;
    var base = inp.getAttribute('data-base'), url = inp.getAttribute('data-idx'), sel = -1, hits = [];
    function render() {
      var q = norm(inp.value.trim());
      if (!q || !idx) { box.hidden = true; return; }
      var words = q.split(/\s+/);
      hits = [];
      for (var i = 0; i < idx.length && hits.length < 400; i++) {
        var e = idx[i], ok = true;
        for (var w = 0; w < words.length && ok; w++) if (e.k.indexOf(words[w]) < 0) ok = false;
        if (ok) hits.push(e);
      }
      hits.sort(function (a, b) { var as = norm(a.t).indexOf(q) === 0 ? 0 : 1, bs = norm(b.t).indexOf(q) === 0 ? 0 : 1; return as - bs || a.t.length - b.t.length; });
      hits = hits.slice(0, 12);
      sel = hits.length ? 0 : -1;
      box.innerHTML = '';
      if (!hits.length) { var p = document.createElement('p'); p.textContent = document.body.getAttribute('data-none') || '∅'; box.appendChild(p); }
      hits.forEach(function (e, i) {
        var a = document.createElement('a'); a.href = base + e.s; if (i === sel) a.className = 'on';
        var t = document.createElement('span'); t.textContent = e.t; a.appendChild(t);
        var ty = document.createElement('span'); ty.className = 'ty'; ty.textContent = e.ty; a.appendChild(ty);
        box.appendChild(a);
      });
      box.hidden = false;
    }
    inp.addEventListener('focus', function () { load(url).then(render); });
    inp.addEventListener('input', function () { load(url).then(render); });
    inp.addEventListener('keydown', function (e) {
      var as = box.querySelectorAll('a');
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!as.length) return; e.preventDefault();
        sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + as.length) % as.length;
        for (var i = 0; i < as.length; i++) as[i].className = i === sel ? 'on' : '';
      } else if (e.key === 'Enter' && sel >= 0 && as[sel]) { e.preventDefault(); location.href = as[sel].href; }
      else if (e.key === 'Escape') box.hidden = true;
    });
    document.addEventListener('click', function (e) { if (!form.contains(e.target)) box.hidden = true; });
  }

  // no-JS search fallback lands on the A-Z page with ?q=: filter it there
  function filterAz() {
    var m = /[?&]q=([^&]*)/.exec(location.search);
    if (!m || !document.querySelector('ul.az')) return;
    var q = norm(decodeURIComponent(m[1].replace(/\+/g, ' ')).trim());
    var lis = document.querySelectorAll('ul.az li');
    for (var i = 0; i < lis.length; i++) lis[i].hidden = q && norm(lis[i].textContent).indexOf(q) < 0;
    var inp = document.querySelector('.sf input'); if (inp) inp.value = decodeURIComponent(m[1].replace(/\+/g, ' '));
  }

  document.addEventListener('DOMContentLoaded', function () {
    Array.prototype.forEach.call(document.querySelectorAll('table.t'), setupTable);
    Array.prototype.forEach.call(document.querySelectorAll('form.sf'), setupSearch);
    filterAz();
  });
})();
