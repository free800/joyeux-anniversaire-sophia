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
  function initStarMap() {
    const canvas = document.getElementById('star-map-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    const cx = size / 2;
    const cy = size / 2;
    const radius = size * 0.44;

    // Exact Local Sidereal Time for 13 Dec 2025, 01:11 UTC+1 (~6.5°N, 2.4°E)
    const LST_HOURS = 5.76;
    const LAT_RAD = (6.5 * Math.PI) / 180;
    const DEG = Math.PI / 180;

    function project(raHours, decDeg) {
      const ha = ((LST_HOURS - raHours) * 15) * DEG;
      const dec = decDeg * DEG;
      const sinAlt = Math.sin(dec) * Math.sin(LAT_RAD) + Math.cos(dec) * Math.cos(LAT_RAD) * Math.cos(ha);
      const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
      if (alt < 0.04) return null;

      const cosAz = (Math.sin(dec) - Math.sin(alt) * Math.sin(LAT_RAD)) / (Math.cos(alt) * Math.cos(LAT_RAD) + 1e-9);
      let az = Math.acos(Math.max(-1, Math.min(1, cosAz)));
      if (Math.sin(ha) > 0) az = 2 * Math.PI - az;

      // Stereographic projection from zenith (North up, East left as looking up at sky)
      const r = radius * ((Math.PI / 2 - alt) / (Math.PI / 2));
      const x = cx - r * Math.sin(az);
      const y = cy - r * Math.cos(az);
      return { x, y, alt };
    }

    // Real bright stars catalog: [id, raHours, decDeg, mag, label?]
    const stars = {
      // Orion
      betelgeuse: [5.92, 7.4, 0.5, 'Bételgeuse'],
      rigel: [5.24, -8.2, 0.12, 'Rigel'],
      bellatrix: [5.42, 6.35, 1.64],
      saiph: [5.80, -9.67, 2.06],
      alnitak: [5.68, -1.94, 1.77],
      alnilam: [5.60, -1.20, 1.69],
      mintaka: [5.53, -0.30, 2.23],
      meissa: [5.58, 9.93, 3.4],
      // Canis Major
      sirius: [6.75, -16.72, -1.46, 'Sirius'],
      mirzam: [6.38, -17.96, 1.98],
      wezen: [7.14, -26.39, 1.83],
      adhara: [6.98, -28.97, 1.50],
      aludra: [7.40, -29.30, 2.45],
      // Canis Minor
      procyon: [7.65, 5.22, 0.38, 'Procyon'],
      gomeisa: [7.45, 8.29, 2.89],
      // Taurus
      aldebaran: [4.60, 16.51, 0.85, 'Aldébaran'],
      elnath: [5.44, 28.61, 1.65],
      zetaTau: [5.63, 21.14, 3.0],
      ain: [4.48, 19.18, 3.53],
      hyadum: [4.33, 15.63, 3.65],
      pleiades: [3.79, 24.11, 2.87, 'Pléiades'],
      // Gemini
      pollux: [7.76, 28.03, 1.14, 'Pollux'],
      castor: [7.58, 31.89, 1.58, 'Castor'],
      alhena: [6.63, 16.40, 1.93],
      tejat: [6.38, 22.51, 2.88],
      mebsuta: [6.73, 25.13, 2.98],
      wasat: [7.34, 21.98, 3.53],
      // Auriga
      capella: [5.28, 46.0, 0.08, 'Capella'],
      menkalinan: [5.99, 44.95, 1.90],
      mahasim: [5.99, 37.21, 2.62],
      hassaleh: [4.95, 33.17, 2.69],
      // Lepus
      arneb: [5.55, -17.82, 2.58],
      nihal: [5.47, -20.76, 2.84],
    };

    const constellations = [
      {
        name: 'ORION',
        labelAt: [5.62, -4.8],
        lines: [
          ['meissa', 'betelgeuse'], ['meissa', 'bellatrix'],
          ['betelgeuse', 'bellatrix'], ['betelgeuse', 'alnitak'],
          ['bellatrix', 'mintaka'], ['mintaka', 'alnilam'], ['alnilam', 'alnitak'],
          ['mintaka', 'rigel'], ['alnitak', 'saiph'], ['rigel', 'saiph'],
        ],
      },
      {
        name: 'GRAND CHIEN',
        labelAt: [6.9, -22.5],
        lines: [
          ['mirzam', 'sirius'], ['sirius', 'wezen'], ['wezen', 'adhara'], ['wezen', 'aludra'],
        ],
      },
      {
        name: 'TAUREAU',
        labelAt: [4.65, 22.8],
        lines: [
          ['pleiades', 'ain'], ['ain', 'hyadum'], ['hyadum', 'aldebaran'],
          ['ain', 'elnath'], ['aldebaran', 'zetaTau'],
        ],
      },
      {
        name: 'GÉMEAUX',
        labelAt: [7.15, 25.5],
        lines: [
          ['castor', 'pollux'], ['castor', 'mebsuta'], ['mebsuta', 'tejat'],
          ['pollux', 'wasat'], ['wasat', 'alhena'],
        ],
      },
      {
        name: 'COCHER',
        labelAt: [5.5, 40.5],
        lines: [
          ['capella', 'menkalinan'], ['menkalinan', 'mahasim'],
          ['mahasim', 'elnath'], ['elnath', 'hassaleh'], ['hassaleh', 'capella'],
        ],
      },
      {
        name: 'PETIT CHIEN',
        labelAt: [7.55, 6.8],
        lines: [['procyon', 'gomeisa']],
      },
    ];

    const projected = {};
    Object.entries(stars).forEach(([id, [ra, dec, mag, label]]) => {
      const p = project(ra, dec);
      if (p) projected[id] = { ...p, mag, label };
    });

    // Deterministic background stars inside the celestial disc
    let seed = 13122025;
    function rand() {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    }

    const bgStars = Array.from({ length: 210 }, () => {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand()) * (radius - 6);
      return {
        x: cx + Math.cos(a) * d,
        y: cy + Math.sin(a) * d,
        r: rand() * 1.15 + 0.35,
        baseAlpha: rand() * 0.55 + 0.18,
        phase: rand() * Math.PI * 2,
        speed: rand() * 0.02 + 0.008,
      };
    });

    // Occasional Geminids shooting star (Dec 13 peak!)
    let meteor = null;
    let frame = 0;

    function maybeSpawnMeteor() {
      if (meteor || Math.random() > 0.005) return;
      const startAngle = -0.7 + (Math.random() - 0.5) * 0.8;
      const sx = cx + Math.cos(startAngle) * (radius * 0.65);
      const sy = cy + Math.sin(startAngle) * (radius * 0.65);
      meteor = {
        x: sx,
        y: sy,
        vx: -(3.2 + Math.random() * 1.8),
        vy: 1.8 + Math.random() * 1.4,
        life: 0,
        maxLife: 42,
      };
    }

    function drawFrame() {
      frame += 1;
      ctx.clearRect(0, 0, size, size);

      // Midnight celestial disc background
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 16, 0, Math.PI * 2);
      const bgGrad = ctx.createRadialGradient(cx, cy * 0.88, 20, cx, cy, radius + 16);
      bgGrad.addColorStop(0, '#1c1530');
      bgGrad.addColorStop(0.55, '#120d20');
      bgGrad.addColorStop(1, '#090611');
      ctx.fillStyle = bgGrad;
      ctx.fill();
      ctx.clip();

      // Subtle Milky Way diagonal glow (passes near Orion / Gemini / Auriga!)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.42);
      const mwGrad = ctx.createLinearGradient(-radius, 0, radius, 0);
      mwGrad.addColorStop(0, 'rgba(222, 180, 124, 0)');
      mwGrad.addColorStop(0.35, 'rgba(189, 144, 86, 0.045)');
      mwGrad.addColorStop(0.5, 'rgba(240, 224, 200, 0.075)');
      mwGrad.addColorStop(0.65, 'rgba(189, 144, 86, 0.045)');
      mwGrad.addColorStop(1, 'rgba(222, 180, 124, 0)');
      ctx.fillStyle = mwGrad;
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
      ctx.restore();

      // Concentric gold astronomical rings
      ctx.strokeStyle = 'rgba(222, 180, 124, 0.14)';
      ctx.lineWidth = 1;
      [radius * 0.35, radius * 0.68, radius].forEach((r) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Background twinkling stars
      for (const s of bgStars) {
        const twinkle = prefersReducedMotion ? 1 : 0.72 + 0.28 * Math.sin(frame * s.speed + s.phase);
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(252, 244, 232, ${s.baseAlpha * twinkle})`;
        ctx.fill();
      }

      // Constellation lines
      ctx.strokeStyle = 'rgba(222, 180, 124, 0.38)';
      ctx.lineWidth = 1.1;
      for (const c of constellations) {
        for (const [aId, bId] of c.lines) {
          const a = projected[aId];
          const b = projected[bId];
          if (!a || !b) continue;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      // Constellation names
      ctx.font = '600 10px "Cormorant Garamond", Georgia, serif';
      ctx.fillStyle = 'rgba(222, 180, 124, 0.62)';
      ctx.textAlign = 'center';
      for (const c of constellations) {
        const lp = project(c.labelAt[0], c.labelAt[1]);
        if (lp) ctx.fillText(c.name, lp.x, lp.y);
      }

      // Bright catalog stars with soft golden/ivory halo
      Object.values(projected).forEach((s) => {
        const starR = Math.max(1.7, 3.6 - s.mag * 0.65);
        const haloR = starR * 4.2;
        const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, haloR);
        g.addColorStop(0, 'rgba(255, 248, 235, 0.95)');
        g.addColorStop(0.35, 'rgba(235, 200, 145, 0.45)');
        g.addColorStop(1, 'rgba(235, 200, 145, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(s.x, s.y, haloR, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(s.x, s.y, starR, 0, Math.PI * 2);
        ctx.fillStyle = '#fffaf2';
        ctx.fill();

        if (s.label) {
          ctx.font = 'italic 11px "Cormorant Garamond", Georgia, serif';
          ctx.fillStyle = 'rgba(250, 240, 224, 0.82)';
          ctx.textAlign = 'left';
          ctx.fillText(s.label, s.x + starR + 5, s.y + 3);
        }
      });

      // Occasional Geminids shooting star
      if (!prefersReducedMotion) {
        maybeSpawnMeteor();
        if (meteor) {
          meteor.life += 1;
          meteor.x += meteor.vx;
          meteor.y += meteor.vy;
          const progress = meteor.life / meteor.maxLife;
          const alpha = Math.sin(progress * Math.PI) * 0.85;
          const tailGrad = ctx.createLinearGradient(
            meteor.x, meteor.y,
            meteor.x - meteor.vx * 11, meteor.y - meteor.vy * 11
          );
          tailGrad.addColorStop(0, `rgba(255, 246, 224, ${alpha})`);
          tailGrad.addColorStop(1, 'rgba(222, 180, 124, 0)');
          ctx.strokeStyle = tailGrad;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(meteor.x, meteor.y);
          ctx.lineTo(meteor.x - meteor.vx * 11, meteor.y - meteor.vy * 11);
          ctx.stroke();
          if (meteor.life >= meteor.maxLife) meteor = null;
        }
      }

      ctx.restore();

      // Outer antique-gold compass ring & cardinal markers
      ctx.strokeStyle = 'rgba(222, 180, 124, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, radius + 16, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = '600 12px "Cormorant Garamond", Georgia, serif';
      ctx.fillStyle = '#deb47c';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('N', cx, cy - radius - 5);
      ctx.fillText('S', cx, cy + radius + 5);
      ctx.fillText('E', cx - radius - 5, cy);
      ctx.fillText('O', cx + radius + 5, cy);

      if (!prefersReducedMotion) {
        requestAnimationFrame(drawFrame);
      }
    }

    drawFrame();
  }

  function initLetterInteractions() {
    initLoveCounter();
    initStarMap();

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
