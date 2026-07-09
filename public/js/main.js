/* ============================================================
   WORLD'S END CHARIOT — front-end interactions
   ============================================================ */

(function () {
  'use strict';

  const panel   = document.getElementById('holderPanel');
  if (!panel) return;

  const sheet   = panel.querySelector('.panel__sheet');
  const img     = document.getElementById('panelImg');
  const name    = document.getElementById('panelName');
  const jp      = document.getElementById('panelJp');
  const id      = document.getElementById('panelId');
  const code    = document.getElementById('panelCode');
  const title   = document.getElementById('panelTitle');
  const desc    = document.getElementById('panelDesc');
  const strip   = panel.querySelector('.panel__ticket-strip');
  const portraitTag = panel.querySelector('.panel__portrait-tag');

  const STAT_KEYS = ['insight', 'willpower', 'might', 'dexterity'];
  const STAT_MAX  = 12;

  function openPanel(data) {
    // ticket strip color
    strip.style.setProperty('--ticket-color', data.color || '#ffd60a');
    sheet.style.setProperty('--ticket-color', data.color || '#ffd60a');
    portraitTag.style.background = data.color || '#ffd60a';

    id.textContent   = data.id;
    code.textContent = data.code;
    name.textContent = data.name;
    jp.textContent   = data.title;
    title.textContent = data.code;
    desc.textContent = data.description;
    img.src = data.image;
    img.alt = data.name;

    // reset stats
    STAT_KEYS.forEach((k) => {
      const fill = document.getElementById('stat-' + k);
      const val  = document.getElementById('val-' + k);
      fill.style.width = '0%';
      fill.style.background = data.color || '#ffd60a';
      val.textContent = '0';
    });

    panel.classList.add('is-open');
    panel.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    // animate stats after slide-in
    requestAnimationFrame(() => {
      setTimeout(() => {
        STAT_KEYS.forEach((k) => {
          const v = data.stats[k] || 0;
          const pct = Math.min(100, (v / STAT_MAX) * 100);
          document.getElementById('stat-' + k).style.width = pct + '%';
          document.getElementById('val-'  + k).textContent = v;
        });
      }, 250);
    });
  }

  function closePanel() {
    panel.classList.remove('is-open');
    panel.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  // ticket click
  document.querySelectorAll('.ticket').forEach((btn) => {
    btn.addEventListener('click', () => {
      const data = btn.getAttribute('data-holder');
      if (!data) return;
      try {
        openPanel(JSON.parse(data));
      } catch (e) {
        console.error('Bad ticket data', e);
      }
    });
  });

  // close interactions
  panel.querySelectorAll('[data-close]').forEach((el) => {
    el.addEventListener('click', closePanel);
  });

  // ESC to close
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && panel.classList.contains('is-open')) closePanel();
  });
  

  // smooth-scroll for hash links
  document.querySelectorAll('a[href*="#"], a[href="/"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const href = a.getAttribute('href');
    if (!href) return;

    const isHome = window.location.pathname === '/' || window.location.pathname === '/index';
    const hashIdx = href.indexOf('#');

    // --- 1) Plain "/#section" or "#section" while already on home → smooth scroll ---
    if (hashIdx !== -1 && isHome) {
      const hash = href.slice(hashIdx);
      const target = hash === '#' ? document.body : document.querySelector(hash);
      if (target) {
        e.preventDefault();
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        // update URL hash without jumping
        history.replaceState(null, '', hash);
        return;
      }
    }

    // --- 2) Plain "/" while already on home → smooth scroll to top ---
    if ((href === '/' || href === '/#') && isHome) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
  });
});

    /* ============================================================
    MISSIONS — tabs, modal, typewriter
    ============================================================ */
  (function () {
    'use strict';

    /* -------- TABS -------- */
    const tabs   = document.querySelectorAll('.tab');
    const cards  = document.querySelectorAll('.mission-card');
    const incEl  = document.getElementById('count-incomplete');
    const comEl  = document.getElementById('count-completed');
    const empty  = document.querySelector('[data-empty]');

    if (tabs.length && cards.length) {
      const tally = { incomplete: 0, completed: 0 };
      cards.forEach(c => { tally[c.dataset.status] = (tally[c.dataset.status] || 0) + 1; });
      if (incEl) incEl.textContent = String(tally.incomplete).padStart(2, '0');
      if (comEl) comEl.textContent = String(tally.completed).padStart(2, '0');

      const apply = (target) => {
        let visible = 0;
        cards.forEach(card => {
          const show = card.dataset.status === target;
          card.style.display = show ? 'flex' : 'none';
          if (show) visible++;
        });
        if (empty) empty.hidden = visible !== 0;
      };

      tabs.forEach(tab => {
        tab.addEventListener('click', () => {
          tabs.forEach(t => t.classList.toggle('is-active', t === tab));
          apply(tab.dataset.tab);
        });
      });

      apply('incomplete'); // start on incomplete
    }

    /* -------- MODAL + TYPEWRITER -------- */
    const modal = document.getElementById('missionModal');
    if (!modal) return;

    const msgEl   = document.getElementById('modalMessage');
    const nameEl  = document.getElementById('modalName');
    const idEl    = document.getElementById('modalId');
    const sender  = document.getElementById('modalSender');
    const date    = document.getElementById('modalDate');
    const dur     = document.getElementById('modalDuration');
    const play    = document.getElementById('modalPlayers');
    const threat  = document.getElementById('modalThreat');
    const progress= document.getElementById('progressFill');
    const timeEl  = document.getElementById('modalTime');
    const endEl   = document.getElementById('modalEnd');
    const skipBtn = document.getElementById('skipBtn');

    let typeState = null;

    const pad = (n) => String(n).padStart(2, '0');

    /* typewriter with natural pauses on punctuation */
    function typeMessage(el, text, baseSpeed = 24) {
      el.textContent = '';

      const cursor = document.createElement('span');
      cursor.className = 'typewriter-cursor';
      cursor.textContent = '▌';
      el.appendChild(cursor);

      const start = performance.now();
      let i = 0;
      let charStart = start;
      let delay = baseSpeed;
      let raf;

      const getDelay = (ch) => {
        if (ch === '\n') return 110;
        if ('.!?'.includes(ch)) return 220;
        if (',;:'.includes(ch)) return 120;
        if ('"\'()'.includes(ch)) return 60;
        if (ch === ' ') return baseSpeed * 0.6;
        return baseSpeed;
      };

      const tick = () => {
        const now = performance.now();

        while (now - charStart >= delay && i < text.length) {
          i++;
          el.textContent = text.substring(0, i);
          el.appendChild(cursor);
          delay = getDelay(text[i - 1] || ' ');
          charStart = now;
        }

        const elapsed = now - start;
        const pct = Math.min(100, (i / text.length) * 100);
        progress.style.width = pct + '%';

        const secs = Math.floor(elapsed / 1000);
        timeEl.textContent = pad(Math.floor(secs / 60)) + ':' + pad(secs % 60);

        if (i < text.length) {
          raf = requestAnimationFrame(tick);
        } else {
          if (cursor.parentNode) cursor.remove();
          endEl.classList.add('is-visible');
          timeEl.textContent = 'END';
          typeState = null;
        }
      };

      raf = requestAnimationFrame(tick);

      return {
        skip() {
          cancelAnimationFrame(raf);
          el.textContent = text;
          if (cursor.parentNode) cursor.remove();
          progress.style.width = '100%';
          timeEl.textContent = 'END';
          endEl.classList.add('is-visible');
          typeState = null;
        }
      };
    }

    function openModal(data) {
      if (typeState) typeState.skip();

      nameEl.textContent = data.name;
      idEl.textContent   = 'MSG #' + String(data.id).padStart(3, '0');
      sender.textContent = 'FROM [' + data.sender + ']'
                        + (data.location ? ' · ' + data.location : '');
      date.textContent    = data.date;
      dur.textContent     = data.duration;
      play.textContent    = data.players;
      threat.textContent  = data.threat;

      // color the threat cell to match the threat level
      threat.classList.remove('threat--normal', 'threat--elevated', 'threat--critical');
      threat.classList.add('threat--' + String(data.threat).toLowerCase());

      progress.style.width = '0%';
      endEl.classList.remove('is-visible');
      timeEl.textContent = '00:00';

      modal.classList.add('is-open');
      modal.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';

      // start typing after the modal animation settles
      setTimeout(() => {
        typeState = typeMessage(msgEl, data.message, 24);
      }, 240);
    }

    function closeModal() {
      modal.classList.remove('is-open');
      modal.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
      if (typeState) typeState.skip();
      setTimeout(() => { msgEl.textContent = ''; }, 300);
    }

    cards.forEach(card => {
      card.addEventListener('click', () => {
        const raw = card.getAttribute('data-mission');
        if (!raw) return;
        try { openModal(JSON.parse(raw)); }
        catch (e) { console.error('Bad mission data', e); }
      });
    });

    modal.querySelectorAll('[data-close]').forEach(el => {
      el.addEventListener('click', closeModal);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.classList.contains('is-open')) closeModal();
    });

    if (skipBtn) {
      skipBtn.addEventListener('click', () => { if (typeState) typeState.skip(); });
    }
  })();

  function initMarquee() {
    const strip = document.querySelector('.ticket-strip');
    const track = strip && strip.querySelector('.ticket-strip__track');
    if (!strip || !track) return;

    const SPEED         = 0.6;     // px / frame at 60fps  (~36 px/s)
    const RESUME_DELAY  = 1200;    // ms before auto-scroll resumes

    let pos = 0;
    let paused = false;
    let resumeTimer = 0;
    let lastTs = 0;
    let dragging = false;
    let dragStartX = 0, dragStartPos = 0;

    // one full set of tickets = half the duplicated track
    const half = () => track.scrollWidth / 2;

    const apply = () => {
      if (-pos >= half()) pos += half();   // wrap forward
      else if (pos > 0)  pos -= half();    // wrap backward
      track.style.transform = 'translate3d(' + pos + 'px,0,0)';
    };

    const pause = (delay) => {
      paused = true;
      clearTimeout(resumeTimer);
      if (delay) resumeTimer = setTimeout(() => { paused = false; }, delay);
    };

    // ── auto-scroll loop ──
    const tick = (ts) => {
      if (!lastTs) lastTs = ts;
      const dt = ts - lastTs;
      lastTs = ts;
      if (!paused) { pos -= SPEED * (dt / 16); apply(); }
      requestAnimationFrame(tick);
    };

    // ── hover ──
    strip.addEventListener('mouseenter', () => pause());
    strip.addEventListener('mouseleave', () => {
      if (!dragging) { paused = false; clearTimeout(resumeTimer); }
    });

    // ── wheel: manual scroll, then auto-resumes ──
    strip.addEventListener('wheel', (e) => {
      e.preventDefault();
      pos -= e.deltaY;
      apply();
      pause(RESUME_DELAY);
    }, { passive: false });

    // ── drag: desktop ──
    strip.addEventListener('mousedown', (e) => {
      if (e.target.closest('.ticket')) return;   // let ticket clicks fire
      dragging = true;
      dragStartX   = e.clientX;
      dragStartPos = pos;
      strip.classList.add('is-dragging');
      pause();
    });
    window.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      pos = dragStartPos + (e.clientX - dragStartX);
      apply();
    });
    window.addEventListener('mouseup', () => {
      if (!dragging) return;
      dragging = false;
      strip.classList.remove('is-dragging');
      pause(RESUME_DELAY);
    });

    // ── touch: mobile ──
    let touchStartX = 0, touchStartPos = 0;
    strip.addEventListener('touchstart', (e) => {
      touchStartX   = e.touches[0].clientX;
      touchStartPos = pos;
      pause();
    }, { passive: true });
    strip.addEventListener('touchmove', (e) => {
      pos = touchStartPos + (e.touches[0].clientX - touchStartX);
      apply();
    }, { passive: true });
    strip.addEventListener('touchend', () => pause(RESUME_DELAY));

    // ── pause while the ticket-holder panel is open ──
    const panel = document.getElementById('holderPanel');
    if (panel) {
      new MutationObserver(() => {
        if (panel.classList.contains('is-open')) {
          pause();
        } else {
          // only auto-resume if the cursor isn't currently sitting on the strip
          paused = !strip.matches(':hover');
        }
      }).observe(panel, { attributes: true, attributeFilter: ['class'] });
    }

    requestAnimationFrame(tick);
  }
  initMarquee();


})();

/* ============================================================
   MUSIC PLAYER + UI CLICK SOUND
   ============================================================ */
(function () {
  'use strict';

  /* =========================================================
   PART A — UI CLICK SOUND (loaded from /audio/click.mp3)
   cloneNode() lets rapid clicks overlap without cutting off.
   Returns the play() promise so callers can chain navigation.
   ========================================================= */
  const clickSound = new Audio('/audio/click.wav');
  clickSound.preload = 'auto';
  clickSound.volume = 0.5;          // fixed — not user-controlled

  let lastClick = 0;

  function playClick() {
    const now = Date.now();
    if (now - lastClick < 55) return Promise.resolve();   // throttle rapid clicks
    lastClick = now;

    try {
      const s = clickSound.cloneNode();
      s.volume = 0.5;
      return s.play().catch(() => {});                    // ignore failures silently
    } catch (e) {
      return Promise.resolve();
    }
  }

  document.addEventListener('click', (e) => {
    // let modified clicks (Ctrl/Cmd/Shift/middle) open in a new tab normally
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;

    /* ---- nav links: play sound, THEN navigate ---- */
    const navLink = e.target.closest('a.nav__link');
    if (navLink && navLink.href && navLink.target !== '_blank') {
      e.preventDefault();                                 // stop the immediate navigation
      playClick().then(() => {                            // wait for audio to actually start
        window.location.href = navLink.href;              // then go
      });
      return;
    }

    /* ---- in-page clickables: just play the sound ---- */
    const trigger = e.target.closest('.tab, .music__btn, .music__close, .ticket, .mission-card, .btn, .mission-modal__skip, .mission-modal__close');
    if (trigger) playClick();
  });

  /* =========================================================
     PART B — MUSIC PLAYER (panel toggle + volume only)
     No play/pause button. Music autoplays on load.
     ========================================================= */
  const audio    = document.getElementById('bgmAudio');
  const btn      = document.getElementById('musicBtn');
  const panel    = document.getElementById('musicPanel');
  const closeBtn = document.getElementById('musicClose');
  const slider   = document.getElementById('musicSlider');
  const volVal   = document.getElementById('musicVol');
  const volIcon  = document.getElementById('volIcon');

  if (!audio || !btn || !panel) return;

  // ---- restore saved volume (or default 50)
  let savedVol = null;
  try { savedVol = localStorage.getItem('wec_volume'); } catch (e) {}
  const startVol = savedVol !== null ? parseInt(savedVol, 10) : 50;
  slider.value = startVol;
  volVal.textContent = startVol;
  audio.volume = Math.max(0, Math.min(1, startVol / 100));

  // ---- panel open/close
  function openPanel() {
    panel.removeAttribute('hidden');
    requestAnimationFrame(() => panel.classList.add('is-open'));
  }
  function closePanel() {
    panel.classList.remove('is-open');
    setTimeout(() => panel.setAttribute('hidden', ''), 250);
  }
  function togglePanel() {
    const isOpen = panel.classList.contains('is-open');
    isOpen ? closePanel() : openPanel();
  }

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    togglePanel();
  });

  closeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    closePanel();
  });

  // close when clicking outside the music widget
  document.addEventListener('click', (e) => {
    if (!panel.classList.contains('is-open')) return;
    if (e.target.closest('.music')) return;
    closePanel();
  });

  // ---- volume icon swap (fa-volume-high / -low / -xmark)
  function updateVolIcon(v) {
    const cls = v === 0
      ? 'fa-volume-xmark'
      : v < 50
        ? 'fa-volume-low'
        : 'fa-volume-high';
    volIcon.className = 'fa-solid ' + cls + ' music__vol-icon';
  }
  updateVolIcon(startVol);

  // ---- volume slider
  function applyVolume(v) {
    audio.volume = Math.max(0, Math.min(1, v / 100));
    volVal.textContent = v;
    updateVolIcon(v);
    try { localStorage.setItem('wec_volume', String(v)); } catch (e) {}
  }
  slider.addEventListener('input', () => applyVolume(parseInt(slider.value, 10)));

  // ---- graceful handling of missing audio file
  audio.addEventListener('error', () => {
    btn.title = 'Audio file missing — drop bgm.mp3 into /public/audio';
    btn.style.opacity = '0.5';
  });

  /* ---- autoplay handling (browser policy friendly) ---- */
  function startOnFirstInteract() {
    if (!audio.paused) return;
    audio.play().catch(() => {});
  }

  function tryAutoplay() {
    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.catch(() => {
        // autoplay blocked — start on first interaction anywhere
        document.addEventListener('click',     startOnFirstInteract, { once: true });
        document.addEventListener('keydown',   startOnFirstInteract, { once: true });
      });
    }
  }

  tryAutoplay();
})();