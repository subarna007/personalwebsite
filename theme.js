// Light or dark, chosen by the reader and remembered in this browser. Runs in <head> so the page never flashes.
(function () {
  var root = document.documentElement, KEY = 'theme';
  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(t) {
    root.setAttribute('data-theme', t);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = t === 'dark' ? '#151412' : '#ffffff';
    document.querySelectorAll('.theme').forEach(function (b) { b.setAttribute('aria-checked', String(t === 'dark')); });
  }
  set(saved() === 'dark' ? 'dark' : 'light');
  var HTML = '<button class="theme" type="button" role="switch" aria-label="Dark mode" title="Light or dark">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.4"/><path d="M12 2.5v2.4M12 19.1v2.400M2.5 12h2.400M19.100 12h2.400M5.300 5.300l1.700 1.700M17 17l1.700 1.700M5.300 18.700L7 17M17 7l1.700-1.700"/></svg>' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.500A8.500 8.500 0 0 1 9.500 4 8.500 8.500 0 1 0 20 14.500z"/></svg><i></i></button>';
  document.addEventListener('DOMContentLoaded', function () {
    var spot = document.querySelector('[data-theme-spot]') || document.querySelector('.top-in');
    if (spot) spot.insertAdjacentHTML(spot.hasAttribute('data-theme-spot') ? 'afterbegin' : 'beforeend', HTML);
    set(root.getAttribute('data-theme'));
    document.addEventListener('click', function (e) {
      var b = e.target.closest('.theme');
      if (!b) return;
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(KEY, next); } catch (err) { /* private mode: lasts for this page */ }
      if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return set(next);
      // The new theme spreads out from the switch, like a light coming on.
      var r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      var far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      document.startViewTransition(function () { set(next); }).ready.then(function () {
        root.animate({ clipPath: ['circle(0 at ' + x + 'px ' + y + 'px)', 'circle(' + far + 'px at ' + x + 'px ' + y + 'px)'] },
          { duration: 480, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' });
      });
    });
  });
  addEventListener('storage', function (e) { if (e.key === KEY && e.newValue) set(e.newValue); });
})();
