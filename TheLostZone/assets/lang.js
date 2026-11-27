(function () {
  var CODES = ['tr', 'en', 'de', 'fr', 'es', 'pt-BR', 'it', 'pl', 'ru', 'uk', 'ja', 'ko', 'zh-Hans'];
  var KEY = 'tlz_lang';
  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  function detect() {
    var list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || 'en'];
    for (var i = 0; i < list.length; i++) {
      var l = String(list[i] || '').toLowerCase();
      if (!l) continue;
      var base = l.split('-')[0];
      if (base === 'pt') return 'pt-BR';
      if (base === 'zh') return 'zh-Hans';
      for (var j = 0; j < CODES.length; j++) {
        var c = CODES[j].toLowerCase();
        if (c === l || c === base) return CODES[j];
      }
    }
    return 'en';
  }
  // Auto-redirect happens only on the language entry page (TheLostZone/index.html).
  if (document.documentElement.hasAttribute('data-entry')) {
    var s = get();
    var target = (s && CODES.indexOf(s) >= 0) ? s : detect();
    if (target !== 'en') location.replace(target + '/' + location.hash);
  }
  document.addEventListener('DOMContentLoaded', function () {
    var sel = document.querySelectorAll('select[data-lang-picker]');
    for (var i = 0; i < sel.length; i++) {
      sel[i].addEventListener('change', function () {
        var o = this.options[this.selectedIndex];
        set(o.getAttribute('data-code'));
        location.href = this.value;
      });
    }
  });
})();
