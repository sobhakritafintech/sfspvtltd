(() => {
  'use strict';

  document.querySelectorAll('[data-next-steps]').forEach((panel) => {
    if (panel.dataset.initialized === 'true') return;
    panel.dataset.initialized = 'true';

    const steps = Array.from(panel.querySelectorAll('.next-step'));
    const button = panel.querySelector('.next-steps-toggle');
    const counter = panel.querySelector('.next-steps-counter');
    if (!steps.length) return;

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let active = Math.max(0, steps.findIndex((step) => step.classList.contains('is-active')));
    let paused = false;
    let timer = null;

    const render = (pulse = true) => {
      steps.forEach((step, index) => {
        const current = index === active;
        step.classList.toggle('is-active', current);
        step.setAttribute('aria-current', current ? 'step' : 'false');
        step.setAttribute('aria-label', `${index + 1} of ${steps.length}: ${step.querySelector('.next-step-copy strong')?.textContent || 'Journey stage'}`);
        if (current && pulse && !motionQuery.matches) {
          step.classList.remove('is-flashing');
          void step.offsetWidth;
          step.classList.add('is-flashing');
        } else {
          step.classList.remove('is-flashing');
        }
      });

      if (counter) counter.textContent = `${String(active + 1).padStart(2, '0')} / ${String(steps.length).padStart(2, '0')}`;
    };

    const stop = () => {
      if (timer !== null) window.clearInterval(timer);
      timer = null;
    };

    const start = () => {
      stop();
      if (paused || document.hidden || motionQuery.matches || steps.length < 2) return;
      timer = window.setInterval(() => {
        active = (active + 1) % steps.length;
        render(true);
      }, 2500);
    };

    const select = (index) => {
      active = (index + steps.length) % steps.length;
      render(true);
      start();
    };

    steps.forEach((step, index) => {
      step.tabIndex = 0;
      step.addEventListener('click', () => select(index));
      step.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          select(index);
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
          event.preventDefault();
          select(index + 1);
          steps[active].focus();
        } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
          event.preventDefault();
          select(index - 1);
          steps[active].focus();
        }
      });
    });

    if (button) {
      button.addEventListener('click', () => {
        paused = !paused;
        button.textContent = paused ? '▶' : 'Ⅱ';
        button.setAttribute('aria-pressed', String(paused));
        button.setAttribute('aria-label', paused ? 'Resume automatic stage highlight' : 'Pause automatic stage highlight');
        start();
      });
    }

    window.addEventListener('resize', () => render(false), { passive: true });
    document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
    const syncMotionPreference = () => {
      if (button) {
        button.disabled = motionQuery.matches;
        button.textContent = paused || motionQuery.matches ? '▶' : 'Ⅱ';
        button.setAttribute('aria-pressed', String(paused || motionQuery.matches));
        button.setAttribute('aria-label', motionQuery.matches
          ? 'Automatic highlighting paused because reduced motion is enabled'
          : paused ? 'Resume automatic stage highlight' : 'Pause automatic stage highlight');
      }
      render(false);
      start();
    };
    if (motionQuery.addEventListener) motionQuery.addEventListener('change', syncMotionPreference);
    else motionQuery.addListener?.(syncMotionPreference);

    render(false);
    if (button) {
      button.textContent = 'Ⅱ';
      button.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-label', 'Pause automatic stage highlight');
      if (motionQuery.matches) {
        button.textContent = '▶';
        button.setAttribute('aria-pressed', 'true');
        button.setAttribute('aria-label', 'Automatic highlighting paused because reduced motion is enabled');
        button.disabled = true;
      }
    }
    start();
  });
})();
