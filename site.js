(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var all = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // The sticker demo: real answers for three photos, before, with the label, and after OCR paints it out.
  var cases = JSON.parse($('#cases').textContent), trick = $('#trick');
  var photos = all('.t-photo img'), kinds = ['original', 'label_large', 'ocr_label_large'];
  var alts = ['', ' with a wrong label stuck beside it', ' after the label was painted out'];
  var c = 0, step = 0;
  function show() {
    var k = cases[c];
    photos.forEach(function (im, i) {
      var src = 'img/hero/' + k.f + '-' + kinds[i] + '.jpg';
      if (im.getAttribute('src') !== src) im.src = src;
      im.classList.toggle('on', i === step);
      im.alt = i === step ? 'Smartphone photo of a ' + k.t.toLowerCase() + alts[i] : '';
    });
    trick.dataset.step = step;
    $('#t-truth').textContent = k.t;
    ['medgemma', 'qwen'].forEach(function (m) {
      var dd = $('#t-' + m);
      dd.textContent = k.a[m][step];
      dd.classList.toggle('fooled', step === 1);
    });
    all('.t-steps button').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.s === step)); });
    all('.t-cases button').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.c === c)); });
  }
  // Play it once, unless the visitor gets there first.
  var auto = calm ? 0 : setTimeout(function () { step = 1; show(); }, 2200);
  trick.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    clearTimeout(auto);
    if (b.dataset.s) step = +b.dataset.s; else { c = +b.dataset.c; step = 0; }
    show();
  });

  // A link to a study (from here or from a demo page) opens it.
  function openTarget() {
    var d = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (d && d.tagName === 'DETAILS') { d.open = true; d.scrollIntoView(); }
  }
  addEventListener('hashchange', openTarget);
  openTarget();

  // Back to top, once the first screen is gone
  var up = $('.up');
  function showUp() { up.classList.toggle('on', scrollY > innerHeight * 0.8); }
  addEventListener('scroll', showUp, { passive: true });
  showUp();

  // Enlarge figures
  var box = $('.lightbox');
  all('.zoom').forEach(function (b) {
    var im = b.querySelector('img');
    b.setAttribute('aria-label', 'Enlarge: ' + im.alt);
    b.addEventListener('click', function () {
      var cap = b.nextElementSibling;
      box.querySelector('img').src = im.src;
      box.querySelector('img').alt = im.alt;
      box.querySelector('p').textContent = cap && cap.tagName === 'FIGCAPTION' ? cap.textContent : '';
      box.showModal();
    });
  });
  box.addEventListener('click', function (e) { if (e.target === box || e.target.closest('.lb-close')) box.close(); });

  // Copy a BibTeX entry
  var toast = $('.toast'), timer;
  function say(t) {
    toast.textContent = t; toast.classList.add('on');
    clearTimeout(timer); timer = setTimeout(function () { toast.classList.remove('on'); }, 2400);
  }
  all('.cite').forEach(function (b) {
    b.addEventListener('click', function () {
      var bib = '@misc{' + b.dataset.key + ',\n  author = {Dahal, Subarna},\n  title = {' + b.dataset.title + '},\n  year = {2026},\n  note = {Preprint},\n  url = {' + b.dataset.url + '}\n}';
      if (!navigator.clipboard) return say('Copying is blocked in this browser');
      navigator.clipboard.writeText(bib).then(function () { say('Citation copied (BibTeX)'); }, function () { say('Copying is blocked in this browser'); });
    });
  });

  // Swap a project's screenshot for the piece of code behind it
  all('.peek').forEach(function (b) {
    var pre = document.getElementById(b.getAttribute('aria-controls'));
    b.addEventListener('click', function () {
      pre.hidden = !pre.hidden;
      b.setAttribute('aria-expanded', String(!pre.hidden));
      b.textContent = pre.hidden ? 'Show the code' : 'Show the app';
    });
  });

  // Previews play only while on screen
  if (!calm && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) { var p = v.play(); if (p) p.then(function () { v.classList.add('on'); }, function () {}); } else v.pause();
      });
    }, { threshold: 0.35 });
    all('.shot video').forEach(function (v) { io.observe(v); });
  }
})();
