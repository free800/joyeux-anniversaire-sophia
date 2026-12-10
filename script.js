(() => {
  const coverScreen = document.getElementById('cover-screen');
  const unlockForm = document.getElementById('unlock-form');
  const passcodeInput = document.getElementById('passcode-input');
  const unlockError = document.getElementById('unlock-error');
  const openHint = document.getElementById('open-hint');
  const letterPage = document.getElementById('letter-page');
  const floatingControls = document.getElementById('floating-controls');
  const progressBar = document.getElementById('progress-bar');
  const themeToggle = document.getElementById('theme-toggle');
  const themeIcon = document.getElementById('theme-icon');
  const themeLabel = document.getElementById('theme-label');
  const musicToggle = document.getElementById('music-toggle');
  const musicLabel = document.getElementById('music-label');

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const STORAGE_KEY = 'sealed_letter_key_v1';

  /* ------------------------------------------------------------------------
     0. Real Piano Recording Player (Clair de Lune — Debussy)
     ------------------------------------------------------------------------ */
  const RomanticMusic = (() => {
    const audio = document.getElementById('bg-music');
    const TARGET_VOL = 0.55;
    let isPlaying = false;
    let fadeTimer = null;

    function clearFade() {
      if (fadeTimer) {
        clearInterval(fadeTimer);
        fadeTimer = null;
      }
    }

    function updateUI() {
      musicToggle.classList.toggle('is-playing', isPlaying);
      musicLabel.textContent = isPlaying ? 'Clair de Lune' : 'Pause';
    }

    function fadeVolume(to, durationMs, onDone) {
      clearFade();
      const from = audio.volume;
      const steps = 25;
      const stepTime = durationMs / steps;
      let current = 0;

      fadeTimer = setInterval(() => {
        current += 1;
        const t = current / steps;
        audio.volume = Math.max(0, Math.min(1, from + (to - from) * t));
        if (current >= steps) {
          clearFade();
          audio.volume = to;
          if (onDone) onDone();
        }
      }, stepTime);
    }

    function start() {
      if (!audio) return;
      audio.volume = 0.01;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            isPlaying = true;
            updateUI();
            fadeVolume(TARGET_VOL, 2000);
          })
          .catch(() => {
            isPlaying = false;
            updateUI();
          });
      } else {
        isPlaying = true;
        updateUI();
        fadeVolume(TARGET_VOL, 2000);
      }
    }

    function pause() {
      if (!audio || !isPlaying) return;
      isPlaying = false;
      updateUI();
      fadeVolume(0, 650, () => {
        audio.pause();
      });
    }

    function toggle() {
      if (isPlaying) {
        pause();
      } else {
        start();
      }
    }

    return { start, pause, toggle };
  })();

  musicToggle.addEventListener('click', () => {
    RomanticMusic.toggle();
  });

  /* ------------------------------------------------------------------------
     1. AES-256-GCM Decryption (Web Crypto API)
     ------------------------------------------------------------------------ */
  function base64ToBytes(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  }

  function normalizePasscode(raw) {
    return String(raw || '').replace(/[\s/.-]+/g, '').trim();
  }

  async function decryptLetter(rawPasscode) {
    const payload = window.__SEALED_LETTER__;
    if (!payload) throw new Error('Missing sealed payload');

    const normalized = normalizePasscode(rawPasscode);
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      enc.encode(normalized),
      { name: 'PBKDF2' },
      false,
      ['deriveKey']
    );

    const aesKey = await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: base64ToBytes(payload.salt),
        iterations: payload.iterations,
        hash: 'SHA-256',
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );

    const decryptedBuf = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: base64ToBytes(payload.iv),
      },
      aesKey,
      base64ToBytes(payload.data)
    );

    return new TextDecoder().decode(decryptedBuf);
  }

  /* ------------------------------------------------------------------------
     2. Live Relationship Counter (Since 13 Dec 2025, 01:11 UTC+1)
     ------------------------------------------------------------------------ */
  let counterInterval = null;

  function initLoveCounter() {
    const cntDays = document.getElementById('cnt-days');
    const cntHours = document.getElementById('cnt-hours');
    const cntMinutes = document.getElementById('cnt-minutes');
    const cntSeconds = document.getElementById('cnt-seconds');
    const counterCaption = document.getElementById('counter-caption');
    if (!cntDays) return;

    const anniversaryStart = new Date('2025-12-13T01:11:00+01:00').getTime();
    const pad2 = (n) => String(n).padStart(2, '0');

    function update() {
      const diffMs = Math.max(0, Date.now() - anniversaryStart);
      const totalSeconds = Math.floor(diffMs / 1000);
      const days = Math.floor(totalSeconds / 86400);
      const hours = Math.floor((totalSeconds % 86400) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;

      cntDays.textContent = String(days);
      cntHours.textContent = pad2(hours);
      cntMinutes.textContent = pad2(minutes);
      cntSeconds.textContent = pad2(seconds);
      if (counterCaption) {
        counterCaption.textContent = 'Et chaque seconde compte à tes côtés ❤️';
      }
    }

    update();
    if (counterInterval) clearInterval(counterInterval);
    counterInterval = setInterval(update, 1000);
  }

  /* ------------------------------------------------------------------------
     3. Bind Letter Interactions After Decryption
     ------------------------------------------------------------------------ */
  function initLetterInteractions() {
    initLoveCounter();

    const backTopBtn = document.getElementById('back-top-btn');
    if (backTopBtn) {
      backTopBtn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      });
    }

    const toastBtn = document.getElementById('toast-btn');
    const toastResponse = document.getElementById('toast-response');
    if (toastBtn && toastResponse) {
      let toastCount = 0;
      const toastMessages = [
        'À nous deux, mon amour — Chapitre II en cours d’écriture... ❤️🥂',
        'Encore toi, et toujours toi, Sophia Georgia AMETEPE. ❤️✨',
        'Aujourd’hui, demain, et pour tous les jours à venir. 🥂❤️',
      ];
      toastBtn.addEventListener('click', () => {
        const msg = toastMessages[toastCount % toastMessages.length];
        toastCount += 1;
        toastResponse.textContent = msg;
        toastResponse.classList.add('show');
        if (!prefersReducedMotion) {
          spawnCelebrationBurst();
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
     4. Unlock & Open Envelope Sequence
     ------------------------------------------------------------------------ */
  // Pre-fill saved passcode on Sophia's own device after first successful unlock
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      passcodeInput.value = saved;
      openHint.textContent = 'Touchez le sceau pour ouvrir';
    }
  } catch (_) {}

  let unlocking = false;

  unlockForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (unlocking) return;

    const code = passcodeInput.value;
    if (!normalizePasscode(code)) {
      unlockError.textContent = 'Entrez votre code secret pour ouvrir.';
      passcodeInput.focus();
      return;
    }

    unlocking = true;
    unlockError.textContent = '';
    passcodeInput.classList.remove('is-error');

    try {
      const decryptedHtml = await decryptLetter(code);
      try {
        localStorage.setItem(STORAGE_KEY, normalizePasscode(code));
      } catch (_) {}

      letterPage.innerHTML = decryptedHtml;
      letterPage.hidden = false;
      document.title = 'Joyeux Anniversaire à Nous — Pour Sophia Georgia AMETEPE ❤️';

      initLetterInteractions();
      RomanticMusic.start();
      coverScreen.classList.add('is-opening');

      setTimeout(() => {
        coverScreen.style.display = 'none';
        floatingControls.classList.add('visible');
        floatingControls.setAttribute('aria-hidden', 'false');
        initRevealObserver();
        updateProgressBar();
      }, prefersReducedMotion ? 100 : 750);
    } catch (_) {
      unlocking = false;
      passcodeInput.classList.remove('is-error');
      void passcodeInput.offsetWidth; // restart shake
      passcodeInput.classList.add('is-error');
      unlockError.textContent = "Ce code n'est pas le bon — réessaie.";
      passcodeInput.select();
    }
  });

  /* ------------------------------------------------------------------------
     5. Scroll Reveal Observer
     ------------------------------------------------------------------------ */
  function initRevealObserver() {
    const revealEls = document.querySelectorAll('.reveal');
    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      revealEls.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14, rootMargin: '0px 0px -40px 0px' }
    );

    revealEls.forEach((el) => observer.observe(el));
  }

  /* ------------------------------------------------------------------------
     6. Reading Progress Bar
     ------------------------------------------------------------------------ */
  function updateProgressBar() {
    const scrollTop = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    if (docHeight <= 0) {
      progressBar.style.width = '0%';
      return;
    }
    const percent = Math.min(100, Math.max(0, (scrollTop / docHeight) * 100));
    progressBar.style.width = `${percent}%`;
  }

  window.addEventListener('scroll', updateProgressBar, { passive: true });
  window.addEventListener('resize', updateProgressBar);

  /* ------------------------------------------------------------------------
     7. Candlelit Evening Mode Toggle ("Mode Bougie")
     ------------------------------------------------------------------------ */
  themeToggle.addEventListener('click', () => {
    const isCandle = document.body.classList.toggle('candle-mode');
    themeIcon.textContent = isCandle ? '☀️' : '🕯️';
    themeLabel.textContent = isCandle ? 'Mode Papier' : 'Mode Bougie';
  });

  /* ------------------------------------------------------------------------
     8. Subtle Ambient Floating Gold & Rose Specks
     ------------------------------------------------------------------------ */
  const ambientCanvas = document.getElementById('ambient-canvas');
  const ambientCtx = ambientCanvas.getContext('2d');
  const celebrationCanvas = document.getElementById('celebration-canvas');
  const celCtx = celebrationCanvas.getContext('2d');
  let ambientParticles = [];
  let burstParticles = [];
  let burstAnimating = false;

  function resizeCanvases() {
    ambientCanvas.width = window.innerWidth;
    ambientCanvas.height = window.innerHeight;
    celebrationCanvas.width = window.innerWidth;
    celebrationCanvas.height = window.innerHeight;
  }

  function createAmbientParticles() {
    const count = Math.min(28, Math.floor(window.innerWidth / 50));
    ambientParticles = Array.from({ length: count }, () => ({
      x: Math.random() * ambientCanvas.width,
      y: Math.random() * ambientCanvas.height,
      r: Math.random() * 2.2 + 0.8,
      vx: (Math.random() - 0.5) * 0.22,
      vy: -(Math.random() * 0.25 + 0.08),
      alpha: Math.random() * 0.35 + 0.12,
      gold: Math.random() > 0.35,
    }));
  }

  function animateAmbient() {
    if (prefersReducedMotion) return;
    ambientCtx.clearRect(0, 0, ambientCanvas.width, ambientCanvas.height);

    for (const p of ambientParticles) {
      p.x += p.vx;
      p.y += p.vy;

      if (p.y < -10) {
        p.y = ambientCanvas.height + 10;
        p.x = Math.random() * ambientCanvas.width;
      }
      if (p.x < -10) p.x = ambientCanvas.width + 10;
      if (p.x > ambientCanvas.width + 10) p.x = -10;

      ambientCtx.beginPath();
      ambientCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ambientCtx.fillStyle = p.gold
        ? `rgba(194, 149, 91, ${p.alpha})`
        : `rgba(165, 62, 86, ${p.alpha * 0.85})`;
      ambientCtx.fill();
    }

    requestAnimationFrame(animateAmbient);
  }

  /* ------------------------------------------------------------------------
     9. Interactive Toast Celebration
     ------------------------------------------------------------------------ */
  function spawnCelebrationBurst() {
    const originX = window.innerWidth / 2;
    const originY = window.innerHeight * 0.72;
    const colors = ['#c2955b', '#e7c68e', '#8b243b', '#d97a8f', '#f6e1c3'];

    for (let i = 0; i < 70; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.45;
      const speed = Math.random() * 8 + 4;
      burstParticles.push({
        x: originX + (Math.random() - 0.5) * 60,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        gravity: 0.14,
        size: Math.random() * 5 + 3,
        color: colors[Math.floor(Math.random() * colors.length)],
        alpha: 1,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.18,
        isHeart: Math.random() > 0.72,
      });
    }

    if (!burstAnimating) {
      burstAnimating = true;
      animateBurst();
    }
  }

  function drawMiniHeart(ctx, x, y, size, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 10, size / 10);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 3);
    ctx.bezierCurveTo(-5, -3, -10, 2, 0, 10);
    ctx.bezierCurveTo(10, 2, 5, -3, 0, 3);
    ctx.fill();
    ctx.restore();
  }

  function animateBurst() {
    celCtx.clearRect(0, 0, celebrationCanvas.width, celebrationCanvas.height);
    burstParticles = burstParticles.filter((p) => p.alpha > 0.02);

    for (const p of burstParticles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.vx *= 0.99;
      p.rotation += p.vRot;
      p.alpha -= 0.011;

      if (p.isHeart) {
        drawMiniHeart(celCtx, p.x, p.y, p.size * 1.5, p.color, p.alpha);
      } else {
        celCtx.save();
        celCtx.translate(p.x, p.y);
        celCtx.rotate(p.rotation);
        celCtx.globalAlpha = p.alpha;
        celCtx.fillStyle = p.color;
        celCtx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
        celCtx.restore();
      }
    }

    if (burstParticles.length > 0) {
      requestAnimationFrame(animateBurst);
    } else {
      burstAnimating = false;
      celCtx.clearRect(0, 0, celebrationCanvas.width, celebrationCanvas.height);
    }
  }

  /* ------------------------------------------------------------------------
     Init
     ------------------------------------------------------------------------ */
  resizeCanvases();
  createAmbientParticles();
  if (!prefersReducedMotion) {
    animateAmbient();
  }

  window.addEventListener('resize', () => {
    resizeCanvases();
    createAmbientParticles();
  });
})();
