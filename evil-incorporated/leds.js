
const SECTIONS = [...document.querySelectorAll('section[id]')];
const NAV = [...document.querySelectorAll('header nav a')];
const label = id => {
  const a = NAV.find(link => link.getAttribute('href') === '#' + id);
  return a ? a.textContent.trim() : id;
};

// The section whose top has passed 40% of the way down the window.
function currentSection() {
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
    return SECTIONS[SECTIONS.length - 1];
  }
  let current = SECTIONS[0];
  for (const s of SECTIONS) {
    if (s.getBoundingClientRect().top <= window.innerHeight * 0.4) current = s;
  }
  return current;
}

const strip = (function () {
  const el = document.getElementById('led-strip');
  if (!el) return { update() {} };

  const DOT = 11;                    // 9 px dot + 2 px gap
  const WHITE = [242, 244, 247];     // a white LED
  const TINT = 0.75;                 // how strongly an ordinary button tints the dots below it
  const SPREAD = 1.0;                // how far each button's colour reaches, in button half-widths
  let dots = [];

  function build() {
    const count = Math.max(8, Math.floor((el.clientWidth - 12) / DOT));
    if (count === dots.length) return;
    el.replaceChildren();
    dots = [];
    for (let i = 0; i < count; i++) {
      const d = document.createElement('i');
      el.append(d);
      dots.push(d);
    }
  }

  const hexToRgb = hex => {
    const n = parseInt(hex.trim().replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };

  function update() {
    build();
    const lamps = NAV.map(a => {
      const r = a.getBoundingClientRect();
      return {
        x: r.left + r.width / 2,
        half: r.width / 2,
        rgb: hexToRgb(getComputedStyle(a).getPropertyValue('--btn') || '#888888'),
        current: a.classList.contains('current'),
      };
    });
    if (!lamps.length) return;

    dots.forEach(d => {
      const r = d.getBoundingClientRect();
      const x = r.left + r.width / 2;
      // Each button lights the dots under it, fading off smoothly with distance.
      let total = 0, strength = 0, glow = 0;
      const mix = [0, 0, 0];
      for (const l of lamps) {

        const u = (x - l.x) / (l.half * SPREAD);
        const w = Math.exp(-u * u * u * u);           // flat under the button, soft edges
        const s = w * (l.current ? 1 : TINT);
        total += w;
        l.rgb.forEach((v, k) => { mix[k] += v * w; });
        strength = Math.max(strength, s);
        if (l.current) glow = Math.max(glow, w);

      }
      const colour = total > 0 ? mix.map(v => v / total) : WHITE;
      // The edge of the LED: mostly white, tinted by the button above.
      const edge = WHITE.map((v, k) => Math.round(v + (colour[k] - v) * strength * 0.7));
      // The halo carries most of the colour, stronger under the current button.
      const alpha = (0.35 + 0.45 * strength).toFixed(2);
      d.style.setProperty('--led', `rgb(${edge.join(',')})`);
      d.style.setProperty('--halo', `rgba(${colour.map(Math.round).join(',')},${alpha})`);
      d.style.boxShadow = `0 0 ${(6 + glow * 6).toFixed(1)}px ${(1 + glow * 1.5).toFixed(1)}px var(--halo)`;
    });
  }

  return { update };
})();

// ---------- Tie it to scrolling ----------
function onScroll() {
  // Show the small title in the bar once the big one has scrolled away, and only
  // if there's room for it beside the buttons.
  const titleBar = document.querySelector('.title-bar');
  const mini = document.querySelector('.mini-title');
  const buttons = document.querySelector('.header-main');
  if (titleBar) document.body.classList.toggle('compact', window.scrollY >= titleBar.offsetHeight);
  if (mini && buttons) {
    document.body.classList.toggle('no-room',
      mini.offsetLeft + mini.offsetWidth + 16 > buttons.getBoundingClientRect().left);
  }

  const s = currentSection();
  if (s) NAV.forEach(a => a.classList.toggle('current', a.getAttribute('href') === '#' + s.id));
  strip.update();
}

onScroll();
window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', onScroll);
