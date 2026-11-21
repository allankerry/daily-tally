const KEY = 'dailyTally.v1';
const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2, '0');
const fmt = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => fmt(new Date());
const nowTime = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

let db = load();
let cur = db.habits[0] && db.habits[0].id;
let view = new Date(); view.setDate(1);
let sel = today();

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && Array.isArray(d.habits) && Array.isArray(d.entries)) return d;
  } catch {}
  return { habits: [{ id: 'milk', name: 'Milk collection' }], entries: [] };
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} }

const mine = () => db.entries.filter(e => e.habit === cur);
const countOn = date => mine().filter(e => e.date === date).length;
const habitName = () => (db.habits.find(h => h.id === cur) || {}).name || '';

function addEntry(date) {
  if (!cur) return;
  db.entries.push({ id: uid(), habit: cur, date, time: nowTime() });
  render();
}
function removeLast(date) {
  const last = mine().filter(e => e.date === date).sort((a, b) => a.time.localeCompare(b.time)).pop();
  if (last) { db.entries = db.entries.filter(e => e.id !== last.id); render(); }
}

function render() {
  renderPicker(); renderToday(); renderStats(); renderCal(); renderDay(); renderBackup(); save();
}

function renderPicker() {
  const p = $('picker'); p.innerHTML = '';
  db.habits.forEach(h => {
    const b = document.createElement('button');
    b.className = 'chip' + (h.id === cur ? ' on' : '');
    b.textContent = h.name;
    b.onclick = () => { cur = h.id; render(); };
    p.appendChild(b);
  });
}

function renderToday() {
  $('todayLabel').textContent = new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  $('todayCount').textContent = countOn(today());
  $('todayHabit').textContent = habitName();
  $('plus').disabled = $('undo').disabled = !cur;
}

function renderStats() {
  const from = $('from').value, to = $('to').value, box = $('stats');
  if (!from || !to || from > to) { box.innerHTML = '<p class="label">Pick a valid period.</p>'; return; }
  const days = Math.round((new Date(to + 'T00:00:00') - new Date(from + 'T00:00:00')) / 864e5) + 1;
  const inRange = mine().filter(e => e.date >= from && e.date <= to);
  const active = new Set(inRange.map(e => e.date)).size, total = inRange.length;
  const stats = [
    [active, 'days with a count'], [days - active, 'days without'],
    [total, 'total times'], [(total / days).toFixed(1), 'avg per day']
  ];
  box.innerHTML = stats.map(s => `<div class="stat"><b>${s[0]}</b><span>${s[1]}</span></div>`).join('') +
    `<div class="stat wide"><b>${streak()} day${streak() === 1 ? '' : 's'}</b><span>current streak</span></div>`;
}

function streak() {
  const set = new Set(mine().map(e => e.date));
  const d = new Date();
  if (!set.has(fmt(d))) d.setDate(d.getDate() - 1); // today not done yet: count up to yesterday
  let n = 0;
  while (set.has(fmt(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

function renderBackup() {
  const el = $('bk');
  let last; try { last = localStorage.getItem('dailyTally.lastExport'); } catch {}
  if (!last) { el.textContent = 'never backed up'; el.className = 'bk warn'; return; }
  const days = Math.round((new Date(today() + 'T00:00:00') - new Date(last + 'T00:00:00')) / 864e5);
  el.textContent = days <= 0 ? 'backed up today' : `backed up ${days}d ago`;
  el.className = 'bk' + (days > 7 ? ' warn' : '');
}

function renderCal() {
  $('monthLabel').textContent = view.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const cal = $('cal'); cal.innerHTML = '';
  const y = view.getFullYear(), m = view.getMonth();
  const offset = (new Date(y, m, 1).getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  for (let i = 0; i < offset; i++) cal.insertAdjacentHTML('beforeend', '<div class="day empty"></div>');
  for (let d = 1; d <= days; d++) {
    const date = `${y}-${pad(m + 1)}-${pad(d)}`, c = countOn(date);
    const el = document.createElement('button');
    el.className = 'day' + (date === today() ? ' today' : '') + (date === sel ? ' sel' : '');
    if (c) el.style.background = `color-mix(in srgb, var(--accent) ${Math.min(c, 4) * 22}%, transparent)`;
    el.innerHTML = `<span>${d}</span>${c ? `<b>${c > 1 ? c : '✓'}</b>` : ''}`;
    el.onclick = () => { sel = date; render(); };
    cal.appendChild(el);
  }
}

function renderDay() {
  const c = sel ? countOn(sel) : 0;
  $('dayTitle').textContent = sel
    ? new Date(sel + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
    : 'Pick a day';
  $('dayTick').checked = c > 0;
  $('dayCount').textContent = c;
  $('dayTick').disabled = $('dayPlus').disabled = !cur || !sel;
  $('dayMinus').disabled = !cur || !sel || c === 0;
}

$('dayTick').onchange = () => {
  const c = countOn(sel);
  if ($('dayTick').checked) { if (c === 0) addEntry(sel); }
  else {
    if (c > 1 && !confirm(`Clear all ${c} counts on this day?`)) { renderDay(); return; }
    db.entries = db.entries.filter(e => !(e.habit === cur && e.date === sel));
    render();
  }
};
$('dayPlus').onclick = () => addEntry(sel);
$('dayMinus').onclick = () => removeLast(sel);

$('plus').onclick = () => addEntry(today());
$('undo').onclick = () => removeLast(today());
$('prev').onclick = () => { view.setMonth(view.getMonth() - 1); render(); };
$('next').onclick = () => { view.setMonth(view.getMonth() + 1); render(); };
$('from').onchange = $('to').onchange = renderStats;

$('habitForm').onsubmit = e => {
  e.preventDefault();
  const name = $('habitName').value.trim();
  if (!name) return;
  const h = { id: uid(), name };
  db.habits.push(h); cur = h.id; $('habitName').value = ''; render();
};
$('delHabit').onclick = () => {
  if (!cur || !confirm(`Remove "${habitName()}" and all its counts?`)) return;
  db.habits = db.habits.filter(h => h.id !== cur);
  db.entries = db.entries.filter(e => e.habit !== cur);
  cur = db.habits[0] && db.habits[0].id; render();
};

// Backup
$('exportBtn').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }));
  a.download = 'dailytally-backup.json'; a.click(); URL.revokeObjectURL(a.href);
  try { localStorage.setItem('dailyTally.lastExport', today()); } catch {}
  renderBackup();
};
$('importBtn').onclick = () => $('importFile').click();
$('importFile').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const d = JSON.parse(r.result);
      if (!Array.isArray(d.habits) || !Array.isArray(d.entries)) throw 0;
      if (confirm(`Replace current data with ${d.habits.length} habits and ${d.entries.length} counts?`)) {
        db = d; cur = db.habits[0] && db.habits[0].id; render();
      }
    } catch { alert('That file is not a valid DailyTally backup.'); }
    e.target.value = '';
  };
  r.readAsText(f);
};

// Theme
function setTheme(t) { document.documentElement.dataset.theme = t; try { localStorage.setItem('dailyTally.theme', t); } catch {} }
(function () {
  let t; try { t = localStorage.getItem('dailyTally.theme'); } catch {}
  setTheme(t || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
})();
$('themeBtn').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');

const first = new Date(); first.setDate(1);
$('from').value = fmt(first); $('to').value = today();
render();
