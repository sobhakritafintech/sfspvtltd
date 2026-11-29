/* Sobhakrita enquiry journey slider — scoped per instance */
(() => {
  'use strict';
  document.querySelectorAll('[data-journey-slider]').forEach((slider) => {
    if (slider.dataset.initialized === 'true') return;
    slider.dataset.initialized = 'true';
    const track = slider.querySelector('.journey-slides');
    const slides = Array.from(slider.querySelectorAll('.journey-slide'));
    const dots = Array.from(slider.querySelectorAll('.journey-dot'));
    const prev = slider.querySelector('.journey-prev');
    const next = slider.querySelector('.journey-next');
    const pause = slider.querySelector('.journey-pause');
    const counter = slider.querySelector('.journey-counter');
    const progress = slider.querySelector('.journey-progress-bar');
    if (!track || !slides.length) return;
    const total = slides.length;
    slides.forEach((slide, index) => { slide.dataset.stepIndex = String(index); });
    const clones = slides.map((slide) => {
      const clone = slide.cloneNode(true);
      clone.classList.remove('active');
      clone.dataset.clone = 'true';
      clone.setAttribute('aria-hidden', 'true');
      clone.inert = true;
      return clone;
    });
    clones.forEach((clone) => track.appendChild(clone));
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let current = 0, timer = null, resetTimer = null, paused = reducedMotion, hovered = false;
    let pointerStart = null, pointerId = null;
    const duration = 5000;
    const pad = n => String(n).padStart(2, '0');
    function sizeCards() {
      const trackStyle = window.getComputedStyle(track);
      const gap = parseFloat(trackStyle.columnGap) || parseFloat(trackStyle.gap) || 0;
      const padLeft = parseFloat(trackStyle.paddingLeft) || 0;
      const padRight = parseFloat(trackStyle.paddingRight) || 0;
      const visibleCount = window.matchMedia && window.matchMedia('(max-width: 700px)').matches ? 1.25 : 3;
      const usable = Math.max(180, slider.clientWidth - padLeft - padRight - gap * (visibleCount - 1));
      const width = Math.max(170, usable / visibleCount);
      track.querySelectorAll('.journey-slide').forEach((slide) => {
        slide.style.flex = `0 0 ${width}px`;
        slide.style.width = `${width}px`;
      });
    }
    function render(animate = true) {
      const logicalIndex = current % total;
      track.style.transition = animate ? '' : 'none';
      const first = slides[0];
      const trackStyle = window.getComputedStyle(track);
      const gap = trackStyle ? (parseFloat(trackStyle.columnGap) || parseFloat(trackStyle.gap) || 0) : 0;
      const step = first ? first.getBoundingClientRect().width + gap : 0;
      const offset = current * step;
      track.style.transform = `translate3d(${-offset}px,0,0)`;
      slides.forEach((slide, i) => {
        slide.classList.toggle('active', i === logicalIndex);
        slide.setAttribute('aria-hidden', 'false');
        slide.inert = false;
      });
      clones.forEach((slide) => {
        slide.classList.remove('active');
        slide.setAttribute('aria-hidden', 'true');
        slide.inert = true;
      });
      dots.forEach((dot, i) => {
        const active = i === logicalIndex;
        dot.classList.toggle('active', active);
        if (active) dot.setAttribute('aria-current', 'step');
        else dot.removeAttribute('aria-current');
      });
      slider.dataset.slide = String(logicalIndex);
      if (counter) counter.textContent = `${pad(logicalIndex + 1)} — ${pad(total)}`;
      if (progress) progress.style.width = `${((logicalIndex + 1) / total) * 100}%`;
    }
    function go(index) {
      current = ((index % total) + total) % total;
      render(true);
      restart();
    }
    function stop() { if (timer) window.clearInterval(timer); timer = null; if (resetTimer) window.clearTimeout(resetTimer); resetTimer = null; }
    function start() {
      stop();
      if (paused || hovered || document.hidden || total < 2) return;
      timer = window.setInterval(() => {
        if (current >= total - 1) {
          current = total;
          render(true);
          if (resetTimer) window.clearTimeout(resetTimer);
          resetTimer = window.setTimeout(() => { current = 0; render(false); resetTimer = null; }, 680);
        } else { current += 1; render(true); }
      }, duration);
    }
    function restart() { start(); }
    function togglePause() {
      paused = !paused;
      if (pause) {
        pause.textContent = paused ? '▶' : 'Ⅱ';
        pause.setAttribute('aria-label', paused ? 'Resume automatic slide rotation' : 'Pause automatic slide rotation');
        pause.setAttribute('aria-pressed', String(paused));
      }
      start();
    }
    prev?.addEventListener('click', () => go(current - 1));
    next?.addEventListener('click', () => go(current + 1));
    dots.forEach(dot => dot.addEventListener('click', () => {
      const index = Number(dot.dataset.index);
      if (Number.isInteger(index) && index >= 0 && index < total) go(index);
    }));
    pause?.addEventListener('click', togglePause);
    slider.addEventListener('mouseenter', () => { hovered = true; stop(); });
    slider.addEventListener('mouseleave', () => { hovered = false; start(); });
    slider.addEventListener('focusin', stop);
    slider.addEventListener('focusout', () => { window.setTimeout(() => { if (!slider.contains(document.activeElement)) start(); }, 0); });
    document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
    window.addEventListener('resize', () => { sizeCards(); render(false); }, { passive: true });
    slider.addEventListener('keydown', e => {
      if (e.target.closest('a,button') && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (e.key === 'ArrowRight') { e.preventDefault(); go(current + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(current - 1); }
    });
    slider.addEventListener('pointerdown', e => {
      if (e.target.closest('button,a')) return;
      pointerStart = e.clientX; pointerId = e.pointerId; stop();
      try { slider.setPointerCapture(pointerId); } catch (_) {}
    });
    slider.addEventListener('pointerup', e => {
      if (pointerStart === null || e.pointerId !== pointerId) return;
      const delta = e.clientX - pointerStart;
      pointerStart = null; pointerId = null;
      if (Math.abs(delta) > Math.max(35, slider.clientWidth * .12)) go(delta < 0 ? current + 1 : current - 1);
      else start();
    });
    slider.addEventListener('pointercancel', () => { pointerStart = null; pointerId = null; start(); });
    sizeCards();
    render(false);
    if (pause) {
      pause.textContent = paused ? '▶' : 'Ⅱ';
      pause.setAttribute('aria-pressed', String(paused));
      pause.setAttribute('aria-label', paused ? 'Resume automatic slide rotation' : 'Pause automatic slide rotation');
    }
    start();
  });
})();
