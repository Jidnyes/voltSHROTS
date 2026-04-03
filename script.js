/* ════════════════════════════════════════════════════════════════
   PULSE Energy Drink — script.js
   Handles: Theme toggle, Flavor system, GSAP animations,
            Particle canvas, Testimonials, Payment modal
════════════════════════════════════════════════════════════════ */

'use strict';

/* ──────────────────────────────────────────────────────────────
   1. FLAVOR DATA
────────────────────────────────────────────────────────────────*/
const FLAVORS = [
  {
    id: 'tropical',
    name: 'TROPICAL NEON',
    sub: 'Mango + Pineapple',
    color: '#00e5ff',
    glow: 'rgba(0,229,255,.36)',
    soft: 'rgba(0,229,255,.08)',
    darkBg: '#06060c',
    lightBg: '#f4f5fa',
    canDark:  'https://placehold.co/260x520/0a1a1e/00e5ff?text=PULSE%0ATROPICAL&font=montserrat',
    canLight: 'https://placehold.co/260x520/e0f7fa/007b96?text=PULSE%0ATROPICAL&font=montserrat',
    scDark:   'https://placehold.co/220x440/0a1a1e/00e5ff?text=TROPICAL&font=montserrat',
    scLight:  'https://placehold.co/220x440/e0f7fa/007b96?text=TROPICAL&font=montserrat',
    desc: 'Mango, pineapple and coconut meet our proprietary ElectroCore™ matrix for peak tropical replenishment.',
    tags: ['Mango', 'Pineapple', 'Coconut Water', 'Vitamin C'],
    price: 499,
  },
  {
    id: 'berry',
    name: 'BERRY BLAST',
    sub: 'Mixed Berry',
    color: '#d946ef',
    glow: 'rgba(217,70,239,.36)',
    soft: 'rgba(217,70,239,.08)',
    darkBg: '#0c060f',
    lightBg: '#fdf4ff',
    canDark:  'https://placehold.co/260x520/1a0622/d946ef?text=PULSE%0ABERRY&font=montserrat',
    canLight: 'https://placehold.co/260x520/fce7ff/9e1fb2?text=PULSE%0ABERRY&font=montserrat',
    scDark:   'https://placehold.co/220x440/1a0622/d946ef?text=BERRY&font=montserrat',
    scLight:  'https://placehold.co/220x440/fce7ff/9e1fb2?text=BERRY&font=montserrat',
    desc: 'Wild blueberry, acai and raspberry packed with antioxidants and our 10× electrolyte complex for explosive performance.',
    tags: ['Blueberry', 'Acai', 'Raspberry', 'Antioxidants'],
    price: 499,
  },
  {
    id: 'citrus',
    name: 'CITRUS SURGE',
    sub: 'Lemon + Orange',
    color: '#f97316',
    glow: 'rgba(249,115,22,.36)',
    soft: 'rgba(249,115,22,.08)',
    darkBg: '#0d0800',
    lightBg: '#fff8f0',
    canDark:  'https://placehold.co/260x520/1a0f02/f97316?text=PULSE%0ACITRUS&font=montserrat',
    canLight: 'https://placehold.co/260x520/fff0db/b05000?text=PULSE%0ACITRUS&font=montserrat',
    scDark:   'https://placehold.co/220x440/1a0f02/f97316?text=CITRUS&font=montserrat',
    scLight:  'https://placehold.co/220x440/fff0db/b05000?text=CITRUS&font=montserrat',
    desc: 'Zesty lemon-orange fusion with grapefruit — bright, electric, and loaded with B12 for the ultimate morning charge.',
    tags: ['Lemon', 'Orange', 'Grapefruit', 'B12'],
    price: 499,
  },
];

/* ──────────────────────────────────────────────────────────────
   2. STATE
────────────────────────────────────────────────────────────────*/
let isDark         = true;
let currentFlavor  = 0;   // index into FLAVORS
let qty            = 1;
let testiIdx       = 0;
const UNIT_PRICE   = 499;

/* ──────────────────────────────────────────────────────────────
   3. DOM REFS
────────────────────────────────────────────────────────────────*/
const html          = document.documentElement;
const tog           = document.getElementById('tog');
const heroCan       = document.getElementById('hero-can');
const heroAura      = document.getElementById('hero-aura');
const flWash        = document.getElementById('fl-wash');
const flGrid        = document.getElementById('fl-grid');
const scCanImg      = document.getElementById('sc-can-img');
const scName        = document.getElementById('sc-name');
const scDesc        = document.getElementById('sc-desc');
const scTags        = document.getElementById('sc-tags');
const tTrack        = document.getElementById('t-trk');
const tDots         = document.getElementById('t-dots');
const mqTrack       = document.getElementById('mq-trk');
const modalOv       = document.getElementById('modal-ov');
const priceDisplay  = document.getElementById('price-d');
const totDisplay    = document.getElementById('tot-d');

/* ──────────────────────────────────────────────────────────────
   4. CSS VAR HELPER
────────────────────────────────────────────────────────────────*/
function setCSSVars(acc, glow, soft) {
  const r = document.documentElement;
  r.style.setProperty('--acc',      acc);
  r.style.setProperty('--acc-glow', glow);
  r.style.setProperty('--acc-soft', soft);
  r.style.setProperty('--acc-mid',  glow.replace('.36', '.18'));
}

/* ──────────────────────────────────────────────────────────────
   5. THEME TOGGLE
────────────────────────────────────────────────────────────────*/
function applyTheme(dark) {
  isDark = dark;
  if (dark) {
    html.classList.add('dark');
    tog.setAttribute('aria-checked', 'true');
  } else {
    html.classList.remove('dark');
    tog.setAttribute('aria-checked', 'false');
  }
  // Update canvas particle color & can image
  updateFlavorVisuals(currentFlavor, false);
  // Restart canvas particles with new color
  restartParticles();
  // Save preference
  localStorage.setItem('pulse-theme', dark ? 'dark' : 'light');
}

tog.addEventListener('click', () => applyTheme(!isDark));
tog.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') applyTheme(!isDark); });

// Restore saved preference
const savedTheme = localStorage.getItem('pulse-theme');
if (savedTheme === 'light') applyTheme(false);

/* ──────────────────────────────────────────────────────────────
   6. CUSTOM CURSOR
────────────────────────────────────────────────────────────────*/
const cDot  = document.getElementById('c-dot');
const cRing = document.getElementById('c-ring');
let mx = 0, my = 0, rx = 0, ry = 0;

document.addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; cDot.style.cssText = `left:${mx}px;top:${my}px`; });

(function animCursor() {
  rx += (mx - rx) * 0.115;
  ry += (my - ry) * 0.115;
  cRing.style.left = rx + 'px';
  cRing.style.top  = ry + 'px';
  requestAnimationFrame(animCursor);
})();

/* ──────────────────────────────────────────────────────────────
   7. PARTICLE CANVAS
────────────────────────────────────────────────────────────────*/
const canvas = document.getElementById('h-canvas');
const ctx    = canvas.getContext('2d');
let cW, cH, particles = [];

function resizeCanvas() {
  cW = canvas.width  = canvas.offsetWidth;
  cH = canvas.height = canvas.offsetHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

class Particle {
  constructor() { this.reset(true); }
  reset(rand) {
    this.x  = Math.random() * cW;
    this.y  = rand ? Math.random() * cH : cH + 5;
    this.vx = (Math.random() - 0.5) * 0.35;
    this.vy = -(Math.random() * 0.5 + 0.15);
    this.r  = Math.random() * 2 + 0.5;
    this.alpha = Math.random() * 0.55 + 0.1;
    this.life  = 0;
    this.max   = Math.random() * 220 + 80;
  }
  update() {
    this.x += this.vx; this.y += this.vy; this.life++;
    if (this.life > this.max || this.y < -5) this.reset(false);
  }
  draw(col) {
    const p   = this.life / this.max;
    const fade = p < 0.1 ? p * 10 : p > 0.8 ? (1 - p) * 5 : 1;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.globalAlpha = this.alpha * fade;
    ctx.fill();
  }
}

function makeParticles(n) {
  particles = [];
  for (let i = 0; i < n; i++) particles.push(new Particle());
}
makeParticles(110);

function restartParticles() { /* already re-read color each frame */ }

let rafId;
function animParticles() {
  ctx.clearRect(0, 0, cW, cH);
  const acc = getComputedStyle(html).getPropertyValue('--acc').trim() || '#00e5ff';
  const glow = getComputedStyle(html).getPropertyValue('--acc-glow').trim();

  // Draw lines between close particles (dark mode only for perf)
  if (isDark) {
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const d  = Math.sqrt(dx * dx + dy * dy);
        if (d < 90) {
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = acc;
          ctx.globalAlpha = (1 - d / 90) * 0.1;
          ctx.lineWidth = 0.5;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
    }
  }

  // In light mode: draw soft glowing orbs instead of lines
  if (!isDark) {
    particles.forEach((p, i) => {
      if (i % 3 === 0) {
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 40);
        grad.addColorStop(0, glow);
        grad.addColorStop(1, 'transparent');
        ctx.beginPath();
        ctx.arc(p.x, p.y, 40, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.globalAlpha = 0.4;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    });
  }

  particles.forEach(p => { p.update(); p.draw(acc); });
  ctx.globalAlpha = 1;
  rafId = requestAnimationFrame(animParticles);
}
animParticles();

/* ──────────────────────────────────────────────────────────────
   8. FLAVOR SYSTEM
────────────────────────────────────────────────────────────────*/
function buildFlavorGrid() {
  flGrid.innerHTML = FLAVORS.map((f, i) => `
    <div class="fl-card${i === 0 ? ' on' : ''}" data-idx="${i}" onclick="selectFlavor(${i})" style="--fc:${f.color}">
      <div class="fl-dot" style="background:${f.color};color:${f.color};"></div>
      <div class="fl-nm">${f.name}</div>
      <div class="fl-sb">${f.sub}</div>
    </div>
  `).join('');
}
buildFlavorGrid();

function selectFlavor(idx) {
  currentFlavor = idx;
  document.querySelectorAll('.fl-card').forEach((c, i) => c.classList.toggle('on', i === idx));
  updateFlavorVisuals(idx, true);
  updateCheckout();
}

function updateFlavorVisuals(idx, animate) {
  const f = FLAVORS[idx];

  // CSS vars
  setCSSVars(f.color, f.glow, f.soft);

  // Can images (dark/light versions)
  const canSrc = isDark ? f.canDark : f.canLight;
  const scSrc  = isDark ? f.scDark  : f.scLight;

  // Hero can
  if (animate) {
    gsap.to(heroCan, { opacity: 0, scale: 0.88, duration: 0.22, onComplete: () => {
      heroCan.src = canSrc;
      gsap.to(heroCan, { opacity: 1, scale: 1, duration: 0.55, ease: 'back.out(1.6)' });
    }});
  } else {
    heroCan.src = canSrc;
  }

  // Showcase can
  if (animate) {
    gsap.to(scCanImg, { opacity: 0, scale: 0.85, duration: 0.22, onComplete: () => {
      scCanImg.src = scSrc;
      gsap.to(scCanImg, { opacity: 1, scale: 1, duration: 0.55, ease: 'back.out(1.6)' });
    }});
  } else {
    scCanImg.src = scSrc;
  }

  // Info text
  scName.textContent = f.name;
  scDesc.textContent = f.desc;
  scTags.innerHTML = f.tags.map(t => `<span class="f-tag">${t}</span>`).join('');

  // Section BG wash
  if (animate) {
    gsap.to(document.querySelector('#flavors'), {
      backgroundColor: isDark ? f.darkBg : f.lightBg,
      duration: 0.65, ease: 'power2.inOut'
    });
  }

  // Checkout flavor selector sync
  const sel = document.getElementById('co-flavor');
  if (sel) sel.value = f.id;
}

/* ──────────────────────────────────────────────────────────────
   9. CHECKOUT QTY & PRICE
────────────────────────────────────────────────────────────────*/
function chQty(delta) {
  qty = Math.max(1, Math.min(99, qty + delta));
  document.getElementById('qty').value = qty;
  updateCheckout();
  gsap.fromTo('#qty', { scale: 1.3 }, { scale: 1, duration: 0.3, ease: 'back.out' });
}

function onCoFlavor() {
  const val = document.getElementById('co-flavor').value;
  const idx = FLAVORS.findIndex(f => f.id === val);
  if (idx >= 0) selectFlavor(idx);
}

function updateCheckout() {
  const f     = FLAVORS[currentFlavor];
  const total = f.price * qty;
  priceDisplay.textContent = `₹${f.price}`;
  totDisplay.textContent   = `₹${total}`;
  // Modal sync
  document.getElementById('m-fl').textContent   = f.name.split(' ').map(w => w[0]+w.slice(1).toLowerCase()).join(' ');
  document.getElementById('m-unit').textContent = f.price;
  document.getElementById('m-qty').textContent  = qty;
  document.getElementById('m-tot').textContent  = total;
  document.getElementById('pay-amt').textContent = total;
}
updateCheckout();

/* ──────────────────────────────────────────────────────────────
   10. PAYMENT MODAL
────────────────────────────────────────────────────────────────*/
function openModal() {
  updateCheckout();
  modalOv.classList.add('open');
  gsap.fromTo('.m-box', { scale: 0.88, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.45, ease: 'back.out(1.5)' });
}

function closeModal() {
  gsap.to('.m-box', { scale: 0.9, opacity: 0, duration: 0.3, ease: 'power2.in',
    onComplete: () => modalOv.classList.remove('open')
  });
}

modalOv.addEventListener('click', e => { if (e.target === modalOv) closeModal(); });

/* Card formatters */
function fmtCard(el) {
  let v = el.value.replace(/\D/g, '').substring(0, 16);
  el.value = v.replace(/(.{4})/g, '$1 ').trim();
}
function fmtExp(el) {
  let v = el.value.replace(/\D/g, '').substring(0, 4);
  if (v.length >= 3) v = v.slice(0, 2) + ' / ' + v.slice(2);
  el.value = v;
}

/* Mock payment processing
 * In production: POST to /api/razorpay/create-order or /api/stripe/create-session (see server.js)
 */
function processPayment() {
  const name  = document.getElementById('f-nm').value.trim();
  const email = document.getElementById('f-em').value.trim();
  const card  = document.getElementById('f-cd').value.trim();
  const exp   = document.getElementById('f-ex').value.trim();
  const cvv   = document.getElementById('f-cv').value.trim();
  const res   = document.getElementById('pay-res');

  if (!name || !email || !card || !exp || !cvv) {
    res.style.color = '#f43f5e';
    res.textContent = '⚠ PLEASE FILL ALL FIELDS';
    gsap.fromTo(res, { x: -8 }, { x: 0, duration: 0.4, ease: 'elastic.out(1,.4)' });
    return;
  }

  const btn = document.querySelector('#modal-ov .co-btn');
  btn.disabled = true;
  btn.textContent = '⏳ PROCESSING…';
  res.textContent = '';

  /* ── RAZORPAY INTEGRATION HOOK ──────────────────────────────────
     Replace this timeout with a real fetch to your backend:
     ─────────────────────────────────────────────────────────────

     Step 1 — Create order on server:
     const { id: order_id, amount, currency } = await fetch('/api/razorpay/create-order', {
       method: 'POST',
       headers: { 'Content-Type': 'application/json' },
       body: JSON.stringify({ flavorId: FLAVORS[currentFlavor].id, quantity: qty })
     }).then(r => r.json());

     Step 2 — Open Razorpay checkout:
     const rzp = new Razorpay({
       key:         'rzp_test_YOUR_KEY_ID',
       order_id,
       amount,
       currency,
       name:        'PULSE LABS',
       description: `${FLAVORS[currentFlavor].name} × ${qty}`,
       handler:     r => verifyPayment(r),
       prefill:     { name, email, contact: document.getElementById('f-ph').value },
       theme:       { color: getComputedStyle(html).getPropertyValue('--acc').trim() }
     });
     rzp.open();

     Step 3 — Verify on server:
     async function verifyPayment(r) {
       const { success } = await fetch('/api/razorpay/verify', {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify(r)
       }).then(r => r.json());
       if (success) showPaySuccess('RAZORPAY_' + r.razorpay_payment_id);
     }
     ────────────────────────────────────────────────────────────── */

  setTimeout(() => {
    if (window.Razorpay) {
      // Real Razorpay flow (requires Razorpay SDK script tag + backend)
      console.log('[PULSE] Razorpay SDK found — open real checkout here');
    }
    // Demo fallback
    showPaySuccess('DEMO_TXN_' + Math.random().toString(36).substring(2, 10).toUpperCase());
  }, 1900);
}

function showPaySuccess(txnId) {
  const btn = document.querySelector('#modal-ov .co-btn');
  const res = document.getElementById('pay-res');
  btn.style.background = '#22c55e';
  btn.style.boxShadow  = '0 0 28px rgba(34,197,94,.4)';
  btn.textContent = '✓ PAYMENT SUCCESSFUL';
  res.style.color  = '#22c55e';
  res.textContent  = `TXN: ${txnId}`;
  gsap.fromTo(res, { scale: 0.8, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: 'back.out' });
  setTimeout(() => {
    closeModal();
    // Reset button
    setTimeout(() => {
      btn.disabled = false;
      btn.style.background = '';
      btn.style.boxShadow  = '';
      btn.innerHTML = `⚡ CONFIRM &amp; PAY ₹<span id="pay-amt">${FLAVORS[currentFlavor].price * qty}</span>`;
      res.textContent = '';
    }, 450);
  }, 3200);
}

/* ──────────────────────────────────────────────────────────────
   11. MARQUEE
────────────────────────────────────────────────────────────────*/
const MQ_WORDS = [
  'UNLEASH YOUR POTENTIAL', 'STAY HYDRATED', 'TASTE THE SURGE',
  'ZERO SUGAR', 'FUEL THE FUTURE', 'PEAK PERFORMANCE',
  'ELECTROLYTE MATRIX', 'NO COMPROMISES', 'REDEFINE YOUR LIMITS',
];
function buildMarquee() {
  const makeItems = () => MQ_WORDS.map((w, i) =>
    `<span class="mq-i${i % 3 === 0 ? ' hi' : ''}">
       ${w}<span style="color:var(--acc);padding:0 1rem;text-shadow:0 0 14px var(--acc-glow);">⚡</span>
     </span>`
  ).join('');
  mqTrack.innerHTML = makeItems() + makeItems();
}
buildMarquee();

/* ──────────────────────────────────────────────────────────────
   12. TESTIMONIAL SLIDER
────────────────────────────────────────────────────────────────*/
const slides     = document.querySelectorAll('.t-slide');
const slideCount = slides.length;

function buildTDots() {
  tDots.innerHTML = Array.from({ length: slideCount }, (_, i) =>
    `<div class="t-dot${i === 0 ? ' on' : ''}" onclick="goTesti(${i})"></div>`
  ).join('');
}
buildTDots();

function goTesti(idx) {
  testiIdx = idx;
  tTrack.style.transform = `translateX(-${idx * 100}%)`;
  document.querySelectorAll('.t-dot').forEach((d, i) => d.classList.toggle('on', i === idx));
}

const testiInterval = setInterval(() => goTesti((testiIdx + 1) % slideCount), 5500);

/* ──────────────────────────────────────────────────────────────
   13. BENTO CARD TILT
────────────────────────────────────────────────────────────────*/
document.querySelectorAll('[data-tilt]').forEach(card => {
  card.addEventListener('mousemove', e => {
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width  - 0.5;
    const y = (e.clientY - r.top)  / r.height - 0.5;
    card.style.transform = `perspective(620px) rotateY(${x * 9}deg) rotateX(${-y * 9}deg) translateZ(6px)`;
    card.style.setProperty('--mx', `${(x + 0.5) * 100}%`);
    card.style.setProperty('--my', `${(y + 0.5) * 100}%`);
  });
  card.addEventListener('mouseleave', () => { card.style.transform = ''; });
});

/* ──────────────────────────────────────────────────────────────
   14. GSAP ANIMATIONS
────────────────────────────────────────────────────────────────*/
gsap.registerPlugin(ScrollTrigger, ScrollToPlugin);

/* ── Hero entrance ── */
const heroTL = gsap.timeline({ delay: 0.15 });
heroTL
  .from('.h-eye', { opacity: 0, y: 28, duration: 0.75, ease: 'power3.out' })
  .from('.h-hl',  { opacity: 0, y: 65, duration: 1,    ease: 'power3.out' },  '-=0.35')
  .from('.h-sub', { opacity: 0, y: 28, duration: 0.7,  ease: 'power3.out' },  '-=0.45')
  .from('.h-stats > div', { opacity: 0, y: 20, stagger: 0.12, duration: 0.55, ease: 'power2.out' }, '-=0.4')
  .from('.h-btns button', { opacity: 0, y: 20, stagger: 0.1,  duration: 0.5,  ease: 'power2.out' }, '-=0.35')
  .from('.can-wrap', { opacity: 0, scale: 0.75, duration: 1.1, ease: 'back.out(1.8)' }, '-=1')
  .from('.h-right > *', { opacity: 0, x: 45, stagger: 0.14, duration: 0.6, ease: 'power2.out' }, '-=0.7')
  .from('.scroll-hint', { opacity: 0, y: -20, duration: 0.6 }, '-=0.3');

/* ── Can float animation ── */
gsap.to('#hero-can', { y: '-22px', duration: 3.6, ease: 'sine.inOut', repeat: -1, yoyo: true });
gsap.to('.can-aura', { scale: 1.16, opacity: 0.7, duration: 3.6, ease: 'sine.inOut', repeat: -1, yoyo: true });
gsap.to('#sc-can-img', { y: '-15px', duration: 3.1, ease: 'sine.inOut', repeat: -1, yoyo: true, delay: 0.4 });

/* ── Generic scroll reveal for .reveal ── */
gsap.utils.toArray('.reveal').forEach(el => {
  gsap.to(el, {
    opacity: 1, y: 0,
    duration: 0.88,
    ease: 'power3.out',
    scrollTrigger: { trigger: el, start: 'top 88%', toggleActions: 'play none none none' }
  });
});

/* ── Parallax: hero grid scrolls at 0.3× ── */
gsap.to('.h-grid', {
  y: '25%',
  ease: 'none',
  scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true }
});

/* ── Parallax: hero can subtle depth ── */
gsap.to('.can-wrap', {
  y: '14%',
  ease: 'none',
  scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: 0.8 }
});

/* ── Ingredient bars animate on scroll ── */
ScrollTrigger.create({
  trigger: '#ingredients',
  start: 'top 72%',
  onEnter: () => {
    document.querySelectorAll('.bar-f').forEach(bar => {
      bar.style.width = bar.dataset.w + '%';
    });
  }
});

/* ── Flavor cards stagger in ── */
ScrollTrigger.create({
  trigger: '#flavors',
  start: 'top 75%',
  onEnter: () => {
    gsap.from('.fl-card', {
      opacity: 0, y: 35, scale: 0.9,
      stagger: 0.1, duration: 0.65, ease: 'back.out(1.5)'
    });
  }
});

/* ── Bento cards stagger in ── */
ScrollTrigger.create({
  trigger: '#ingredients',
  start: 'top 70%',
  onEnter: () => {
    gsap.from('.bc', {
      opacity: 0, y: 40, scale: 0.96,
      stagger: 0.08, duration: 0.7, ease: 'power3.out'
    });
  }
});

/* ── Testimonial wrap fade ── */
ScrollTrigger.create({
  trigger: '#testi',
  start: 'top 78%',
  onEnter: () => {
    gsap.from('.t-wrap', { opacity: 0, y: 40, duration: 0.85, ease: 'power3.out' });
  }
});

/* ── Checkout section ── */
ScrollTrigger.create({
  trigger: '#checkout',
  start: 'top 78%',
  onEnter: () => {
    gsap.from('.p-card', { opacity: 0, x: -50, duration: 0.85, ease: 'power3.out' });
    gsap.from('.feat-l', { opacity: 0, x:  50, duration: 0.85, ease: 'power3.out', delay: 0.15 });
  }
});

/* ── Navbar background on scroll ── */
ScrollTrigger.create({
  trigger: 'body',
  start: 'top -80px',
  onToggle: self => {
    document.getElementById('nav').style.background = self.isActive
      ? (isDark ? 'rgba(6,6,12,.95)' : 'rgba(244,245,250,.97)')
      : (isDark ? 'rgba(6,6,12,.74)' : 'rgba(244,245,250,.84)');
  }
});

/* ──────────────────────────────────────────────────────────────
   15. KEYBOARD NAV
────────────────────────────────────────────────────────────────*/
document.addEventListener('keydown', e => {
  if (e.key === 'Escape')      closeModal();
  if (e.key === 'ArrowRight')  goTesti((testiIdx + 1) % slideCount);
  if (e.key === 'ArrowLeft')   goTesti((testiIdx - 1 + slideCount) % slideCount);
});
