const sceneSvg = document.getElementById('stage');
const toggleBtn = document.getElementById('motion');
const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');

const vessels = [
  { x: 1060, y: 550, scale: .68, offset: 1.3, pace: .68, tilt: 5, hooks: [976, 1144] },
  { x: 710, y: 662, scale: 1.02, offset: 0, pace: .82, tilt: 7, hooks: [600, 800] },
  { x: 1220, y: 789, scale: 1.16, offset: 2.5, pace: .62, tilt: 6, hooks: [1125, 1345] }
].map((vessel, n) => ({
  ...vessel,
  node: document.getElementById('boat' + n),
  rope: document.getElementById('strings' + n)
}));

let isHalted = motionQuery.matches;
let clock = 0;
let lastStamp = null;
let rafId = null;

function renderVessels(t) {
  for (const vessel of vessels) {
    const wave = t * vessel.pace + vessel.offset;
    const px = vessel.x + Math.sin(wave * .65) * 9;
    const py = vessel.y + Math.sin(wave) * 17;
    const deg = Math.sin(wave + .7) * vessel.tilt;
    const rad = deg * Math.PI / 180;
    vessel.node.setAttribute('transform', `translate(${px} ${py}) rotate(${deg}) scale(${vessel.scale})`);
    const tieOffs = [[-124, -6], [119, -17]].map(([ax, ay]) => ({
      x: px + vessel.scale * (ax * Math.cos(rad) - ay * Math.sin(rad)),
      y: py + vessel.scale * (ax * Math.sin(rad) + ay * Math.cos(rad))
    }));
    vessel.rope.setAttribute('d', tieOffs.map((pt, k) => `M${vessel.hooks[k]} 30 L${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`).join(' '));
  }
}

function loop(now) {
  if (isHalted || document.hidden) { rafId = null; lastStamp = null; return; }
  if (lastStamp !== null) clock += Math.min((now - lastStamp) / 1000, .05);
  lastStamp = now;
  renderVessels(clock);
  rafId = requestAnimationFrame(loop);
}

function applyPlayState() {
  document.body.classList.toggle('paused', isHalted);
  toggleBtn.setAttribute('aria-pressed', String(isHalted));
  const caption = isHalted ? 'Play puppet show' : 'Pause puppet show';
  toggleBtn.setAttribute('aria-label', caption);
  toggleBtn.title = caption;
  if (rafId !== null) cancelAnimationFrame(rafId);
  rafId = null;
  lastStamp = null;
  if (!isHalted && !document.hidden) rafId = requestAnimationFrame(loop);
}

toggleBtn.addEventListener('click', () => {
  isHalted = !isHalted;
  document.body.classList.toggle('motion-enabled', !isHalted);
  applyPlayState();
});
motionQuery.addEventListener('change', ev => {
  isHalted = ev.matches;
  document.body.classList.remove('motion-enabled');
  applyPlayState();
});
document.addEventListener('visibilitychange', applyPlayState);

function fitScene() {
  const aspect = innerWidth / innerHeight;
  if (aspect < .85) {
    const span = 1120 * aspect;
    sceneSvg.setAttribute('viewBox', `${560 - span / 2} 0 ${span} 1120`);
    sceneSvg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    Object.assign(vessels[0], { x: 650, scale: .5, hooks: [589, 711] });
    Object.assign(vessels[1], { x: 585, scale: .8, hooks: [486, 680] });
    Object.assign(vessels[2], { x: 660, scale: .75, hooks: [567, 749] });
  } else {
    sceneSvg.setAttribute('viewBox', '0 0 1600 1000');
    sceneSvg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    Object.assign(vessels[0], { x: 1060, scale: .68, hooks: [976, 1144] });
    Object.assign(vessels[1], { x: 710, scale: 1.02, hooks: [600, 800] });
    Object.assign(vessels[2], { x: 1220, scale: 1.16, hooks: [1125, 1345] });
  }
  renderVessels(clock);
}

addEventListener('resize', fitScene);
fitScene();
renderVessels(0);
applyPlayState();

document.getElementById('year').textContent = new Date().getFullYear();

document.querySelectorAll('.section-head>div:first-child').forEach(titleBlock => {
  const cord = document.createElement('span');
  cord.className = 'thread';
  cord.setAttribute('aria-hidden', 'true');
  titleBlock.prepend(cord);
});

function animateFigure(label) {
  const parts = label.textContent.match(/^([\d.]+)(.*)$/);
  if (!parts) return;
  const goal = parseFloat(parts[1]);
  const tail = parts[2];
  const places = (parts[1].split('.')[1] || '').length;
  const begin = performance.now();
  (function step(now) {
    const progress = Math.min((now - begin) / 1600, 1);
    const smooth = 1 - Math.pow(1 - progress, 3);
    label.textContent = (goal * smooth).toFixed(places) + tail;
    if (progress < 1) requestAnimationFrame(step);
  })(begin);
}

if (!motionQuery.matches && 'IntersectionObserver' in window) {
  const revealMap = [
    ['.section-head', 'lower'], ['.service-row', 'from-left'], ['.cotton-art', 'pop'], ['.chain li', 'from-right'],
    ['.why-grid li', ''], ['.metric', ''], ['.industry-area', ''], ['.industries li', ''],
    ['.client-wall h3', ''], ['.client-list li', ''],
    ['.contact-list li', 'from-left'], ['.site-footer', '']
  ];

  const revealWatcher = new IntersectionObserver(hits => {
    hits.forEach(hit => {
      if (!hit.isIntersecting) return;
      hit.target.classList.add('in');
      if (hit.target.matches('.metric')) animateFigure(hit.target.querySelector('strong'));
      revealWatcher.unobserve(hit.target);
    });
  }, { threshold: .15, rootMargin: '0px 0px -40px 0px' });

  revealMap.forEach(([query, variant]) => {
    document.querySelectorAll(query).forEach(item => {
      if (item.getBoundingClientRect().top < innerHeight) return;
      const peers = [...item.parentElement.children];
      item.style.setProperty('--stagger', Math.min(peers.indexOf(item), 6) * 90 + 'ms');
      item.classList.add('reveal');
      if (variant) item.classList.add(variant);
      revealWatcher.observe(item);
    });
  });

  const scrollHint = document.querySelector('.scroll-cue');
  let pending = false;
  addEventListener('scroll', () => {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      const offsetY = scrollY;
      const viewH = innerHeight;
      if (offsetY < viewH * 1.3) {
        sceneSvg.style.transform = `translateY(${offsetY * .38}px)`;
        scrollHint.style.opacity = Math.max(0, 1 - offsetY / (viewH * .35));
      }
      pending = false;
    });
  }, { passive: true });
}

const menuAnchors = [...document.querySelectorAll('.topnav a')];
function markCurrent(zoneId) {
  menuAnchors.forEach(anchor => anchor.classList.toggle('active', anchor.getAttribute('href') === '#' + zoneId));
}
if ('IntersectionObserver' in window) {
  const zoneWatcher = new IntersectionObserver(hits => {
    hits.forEach(hit => { if (hit.isIntersecting) markCurrent(hit.target.id || ''); });
  }, { rootMargin: '-45% 0px -50% 0px' });
  document.querySelectorAll('main, #services, #cotton, #why, #clients, #contact').forEach(zone => zoneWatcher.observe(zone));
}

document.querySelector('.brand').addEventListener('click', ev => {
  ev.preventDefault();
  scrollTo({ top: 0, behavior: 'smooth' });
});
