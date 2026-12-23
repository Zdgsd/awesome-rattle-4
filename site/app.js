(() => {
  const q = document.getElementById('q');
  const cards = [...document.querySelectorAll('.card')];
  const groups = [...document.querySelectorAll('.grp')];
  const secs = [...document.querySelectorAll('.sec')];
  const top = document.getElementById('most-starred');
  const chipBox = document.getElementById('chips');
  const count = document.getElementById('count');
  const empty = document.getElementById('empty');
  let active = 'All';

  const names = ['All', ...secs.map(s => s.dataset.s)];
  chipBox.innerHTML = names.map(s => `<button type="button" class="chip${s === active ? ' on' : ''}" data-s="${s}">${s}</button>`).join('');
  const setChip = s => { active = s; chipBox.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c.dataset.s === s)); };

  const apply = () => {
    const words = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let n = 0;
    cards.forEach(c => {
      const ok = (active === 'All' || c.dataset.s === active) && words.every(w => c.dataset.t.includes(w));
      c.hidden = !ok;
      if (ok) n++;
    });
    groups.forEach(g => { g.hidden = !g.querySelector('.card:not([hidden])'); });
    secs.forEach(s => { s.hidden = !s.querySelector('.card:not([hidden])'); });
    if (top) top.hidden = words.length > 0 || !(active === 'All' || active === 'Community projects');
    count.textContent = `${n} of ${cards.length} entries`;
    empty.hidden = n > 0;
  };

  chipBox.addEventListener('click', e => {
    const b = e.target.closest('.chip');
    if (!b) return;
    setChip(b.dataset.s);
    b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    apply();
  });
  q.addEventListener('input', apply);
  addEventListener('keydown', e => {
    if (document.body.classList.contains('playing')) return;
    if (e.key === '/' && document.activeElement !== q) { e.preventDefault(); q.focus(); }
    if (e.key === 'Escape') { q.value = ''; apply(); q.blur(); }
  });
  document.querySelectorAll('.tiles a').forEach(a => a.addEventListener('click', () => {
    q.value = '';
    setChip('All');
    apply();
  }));
  apply();

  const play = document.getElementById('play');
  let game;
  const load = () => game || (game = import('./game.js'));
  play.addEventListener('pointerenter', load, { once: true });
  play.addEventListener('focus', load, { once: true });
  play.addEventListener('click', () => {
    play.classList.add('busy');
    load().then(m => {
      play.classList.remove('busy');
      m.open(cards.map(c => ({
        name: c.querySelector('.n').textContent,
        url: c.href,
        desc: c.querySelector('.d').textContent,
        section: c.dataset.s
      })), play);
    }).catch(() => { play.classList.remove('busy'); game = null; });
  });
})();
