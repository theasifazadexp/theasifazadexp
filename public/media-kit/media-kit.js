const byId = id => document.getElementById(id);
const keys = ['youtube','instagram','substack'];
let bn = false;
let stats = {};
const root = document.documentElement;
root.classList.toggle('light', matchMedia('(prefers-color-scheme: light)').matches);
byId('theme').onclick = () => root.classList.toggle('light');
byId('print').onclick = () => window.print();
byId('lang').onclick = () => {
  bn = !bn;
  root.lang = bn ? 'bn' : 'en';
  byId('lang').textContent = bn ? 'English' : 'বাংলা';
  document.querySelectorAll('[data-bn]').forEach(el => {
    el.dataset.en ??= el.textContent;
    el.textContent = bn ? el.dataset.bn : el.dataset.en;
  });
  render();
};

function render() {
  const locale = bn ? 'bn-BD' : 'en-US';
  const fmt = n => n.toLocaleString(locale);
  for (const key of keys) {
    const el = byId(key);
    const item = stats[key];
    const label = el.querySelector('time');
    if (!item) {
      label.textContent = bn ? 'সংখ্যা পাওয়া যাচ্ছে না' : 'Count unavailable';
      continue;
    }
    el.querySelector('strong').textContent = fmt(item.audience);
    const details = [];
    for (const [field, name, translated] of [['views','views','ভিউ'],['videos','videos','ভিডিও'],['posts','posts','পোস্ট']]) {
      if (item[field] != null) details.push(fmt(item[field]) + ' ' + (bn ? translated : name));
    }
    el.querySelector('p').textContent = details.join(' · ');
    const date = new Date(item.time);
    label.dateTime = date.toISOString();
    const old = item.stale || Date.now() - item.time > 960000;
    label.textContent = (old ? (bn ? 'সর্বশেষ তথ্য ' : 'Last known · ') : (bn ? 'আপডেট ' : 'Checked · ')) +
      date.toLocaleString(locale, {dateStyle:'medium',timeStyle:'short'});
  }
}

async function refresh() {
  let data = {};
  try {
    const res = await fetch('/api/media-kit', {signal:AbortSignal.timeout(10000)});
    if (res.ok) data = await res.json();
  } catch {}
  for (const key of keys) {
    const item = data?.[key];
    if (Number.isSafeInteger(item?.audience) && item.audience >= 0 && Number.isFinite(item.time)) {
      stats[key] = item;
      try { localStorage.setItem('kit.' + key, JSON.stringify(item)); } catch {}
    } else if (stats[key]) stats[key].stale = true;
  }
  render();
}
for (const key of keys) {
  try {
    const saved = JSON.parse(localStorage.getItem('kit.' + key));
    if (Number.isSafeInteger(saved?.audience) && Number.isFinite(saved.time)) stats[key] = {...saved, stale:true};
  } catch {}
}
render();
refresh();
setInterval(refresh, 900000);

async function recent(src, id, host) {
  try {
    const res = await fetch('/api/latest?src=' + src);
    const first = (await res.json()).items[0];
    const url = new URL(first.url);
    if (url.protocol !== 'https:' || url.hostname !== host || !first.title) return;
    byId(id).href = url.href;
    byId(id).querySelector('b').textContent = first.title + ' ↗';
  } catch {}
}
recent('youtube','video','www.youtube.com');
recent('blog','article','digitalsage.substack.com');