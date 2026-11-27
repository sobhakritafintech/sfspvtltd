/* Config-driven Special Days & Updates banner — Node and static-host compatible. */
(function () {
  'use strict';
  var root = document.getElementById('special-day-root');
  if (!root) return;
  var configUrl = '/config/special-days.config.json';
  var manifestUrl = '/banners/manifest.json';
  var partialUrl = '/banner.html';
  var settings = { autoScrollMs: 4500, transitionMs: 450, updatesMode: 'merge', showCaptionOverlay: false };
  var timer = null, index = 0, track = null, slides = [], dots = [], hoverPaused = false;
  function json(url) { return fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); }
  function text(v) { return String(v == null ? '' : v); }
  function safeUrl(v) {
    var s = text(v).replace(/\\/g, '/');
    var parts = s.split('/');
    if (parts.length !== 3 || parts[0] !== 'banners') return '';
    var folder = parts[1], file = parts[2];
    if (!/^[a-z0-9-]+$/i.test(folder) || !file || file === '.' || file === '..' || /[\\/]/.test(file)) return '';
    if (!/\.(webp|png|jpe?g)$/i.test(file)) return '';
    return '/banners/' + encodeURIComponent(folder) + '/' + encodeURIComponent(file);
  }
  function todayMD() {
    var p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', month: '2-digit', day: '2-digit' }).formatToParts(new Date()), o = {};
    p.forEach(function (x) { if (x.type === 'month' || x.type === 'day') o[x.type] = x.value; });
    return o.month + '-' + o.day;
  }
  function previewSlug() { try { return new URLSearchParams(location.search).get('festival'); } catch (_) { return null; } }
  function normalizeManifest(data) {
    if (Array.isArray(data)) return data;
    if (data && Array.isArray(data.folders)) return data.folders;
    if (data && data.images && Array.isArray(data.images)) return [{ folder: 'updates', images: data.images }];
    return [];
  }
  function imagesFor(manifest, entryOrFolder) {
    var names = typeof entryOrFolder === 'string' ? [entryOrFolder] : [entryOrFolder && (entryOrFolder.folder || entryOrFolder.slug)].concat(entryOrFolder && Array.isArray(entryOrFolder.aliases) ? entryOrFolder.aliases : []);
    names = names.filter(Boolean);
    var list = [];
    names.forEach(function (name) {
      var item = manifest.find(function (x) { return x.folder === name || x.slug === name; });
      if (item && Array.isArray(item.images)) list = list.concat(item.images);
    });
    var seen = Object.create(null);
    return list.map(function (v) { return safeUrl(typeof v === 'string' ? v : v && (v.path || v.src || v.file)); }).filter(function (url) { if (!url || seen[url]) return false; seen[url] = true; return true; }).sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }); });
  }
  function create(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }
  function stop() { if (timer) window.clearInterval(timer); timer = null; }
  function paused() { return hoverPaused || document.hidden; }
  function go(n) {
    if (!track || !slides.length) return;
    index = (n + slides.length) % slides.length;
    track.style.transform = 'translateX(-' + (index * 100) + '%)';
    dots.forEach(function (d, i) { d.classList.toggle('is-current', i === index); d.setAttribute('aria-pressed', i === index ? 'true' : 'false'); });
  }
  function start() {
    stop();
    if (slides.length < 2) return;
    timer = window.setInterval(function () { if (!paused()) go(index + 1); }, Math.max(1000, Number(settings.autoScrollMs) || 4500));
  }
  function captionFor(entry) {
    var box = create('div', 'sd-caption');
    var title = create('h2'); title.textContent = text(entry.titleTe) + (entry.titleEn ? ' · ' + text(entry.titleEn) : '');
    var msg = create('p'); msg.textContent = text(entry.messageTe);
    box.appendChild(title); box.appendChild(msg); return box;
  }
  function render(images, entry) {
    if (!images.length) return;
    return fetch(partialUrl, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('Banner partial unavailable'); return r.text(); }).then(function (html) {
      root.innerHTML = html;
      track = root.querySelector('#sd-track');
      var dotsHost = root.querySelector('#sd-dots');
      if (!track || !dotsHost) throw new Error('Banner partial has missing required elements');
      track.style.setProperty('--sd-transition', (Number(settings.transitionMs) || 450) + 'ms');
      slides = []; dots = [];
      images.forEach(function (src, i) {
        var slide = create('div', 'sd-slide');
        slide.style.setProperty('--sd-image', 'url("' + src.replace(/"/g, '%22') + '")');
        var img = create('img'); img.src = src; img.alt = entry ? text(entry.titleEn || entry.slug) : 'Sobhakrita Fintech Solutions updates'; img.loading = i === 0 ? 'eager' : 'lazy'; img.decoding = 'async';
        slide.appendChild(img);
        if (settings.showCaptionOverlay && entry) slide.appendChild(captionFor(entry));
        track.appendChild(slide); slides.push(slide);
        var dot = create('button', 'sd-dot' + (i === 0 ? ' is-current' : '')); dot.type = 'button'; dot.setAttribute('aria-label', 'Show banner ' + (i + 1) + ' of ' + images.length); dot.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
        dot.addEventListener('click', function () { go(i); start(); });
        dotsHost.appendChild(dot); dots.push(dot);
      });
      root.classList.add('is-active');
      var viewport = root.querySelector('#sd-viewport');
      if (viewport) {
        viewport.addEventListener('mouseenter', function () { hoverPaused = true; });
        viewport.addEventListener('mouseleave', function () { hoverPaused = false; });
        var touchStartX = null;
        viewport.addEventListener('touchstart', function (event) { if (event.touches && event.touches.length === 1) touchStartX = event.touches[0].clientX; }, { passive: true });
        viewport.addEventListener('touchend', function (event) {
          if (touchStartX === null || !event.changedTouches || !event.changedTouches.length) return;
          var delta = event.changedTouches[0].clientX - touchStartX;
          if (Math.abs(delta) > 45 && slides.length > 1) { go(index + (delta < 0 ? 1 : -1)); start(); }
          touchStartX = null;
        }, { passive: true });
        viewport.addEventListener('keydown', function (event) {
          if (event.key === 'ArrowRight') { go(index + 1); start(); }
          else if (event.key === 'ArrowLeft') { go(index - 1); start(); }
        });
      }
      document.addEventListener('visibilitychange', function () { if (!document.hidden) start(); else stop(); });
      start();
    });
  }
  Promise.all([json(configUrl), json('/api/banners').catch(function () { return json(manifestUrl); }).catch(function () { return json('/banners/manifest.json'); })]).then(function (results) {
    var cfg = results[0] || {}, manifest = normalizeManifest(results[1]);
    settings = Object.assign(settings, cfg.settings || {});
    var entries = Array.isArray(cfg.specialDays) ? cfg.specialDays : [];
    var preview = previewSlug(), entry = null, activeEntries = [];
    if (preview) {
      entry = entries.find(function (x) { return x.folder === preview || x.slug === preview || (Array.isArray(x.aliases) && x.aliases.indexOf(preview) !== -1); }) || null;
      if (entry) activeEntries = [entry];
    }
    if (!entry) {
      activeEntries = entries.filter(function (x) { return x.date === todayMD(); });
      entry = activeEntries.length ? activeEntries[0] : null;
    }
    // If two occasions fall on the same date, include images from every matching occasion.
    var festivalImages = activeEntries.reduce(function (all, day) {
      return all.concat(imagesFor(manifest, day));
    }, []);
    var updates = imagesFor(manifest, 'updates');
    var selected = [];
    if (preview && entry && festivalImages.length) selected = settings.updatesMode === 'merge' ? festivalImages.concat(updates) : festivalImages;
    else if (entry && festivalImages.length) selected = settings.updatesMode === 'merge' ? festivalImages.concat(updates) : festivalImages;
    else if (updates.length) selected = updates;
    if (selected.length) return render(selected, entry);
    // Keep root fully collapsed; no partial request or layout shift when inactive.
    root.classList.remove('is-active'); root.style.display = 'none'; root.style.height = '0';
  }).catch(function (err) { root.classList.remove('is-active'); root.style.display = 'none'; root.style.height = '0'; if (window.console && console.warn) console.warn('[special-days] Banner not loaded:', err.message); });
  window.addEventListener('beforeunload', stop);
}());
