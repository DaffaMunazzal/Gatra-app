import { placeTip } from "./main.js";
import { products } from "./products-data.js";
import { esc, icon, tabKeys } from "./shared.js";
import { formatRupiah, formatCompactRupiah, toKey, fromKey, todayKey, addDays, getMonthKey, weekday, weekStart, formatDate, longDate } from "./format.js";
import { productInfo, sales, dayStats, calendarColors, calendarNotes, schedules, restocks, tasks } from "./dashboard-data.js";

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const ico = (id, tint) => `<span class="ico tint-${tint}">${icon(id)}</span>`;
const time = (value, text) => `<time datetime="${value}">${text}</time>`;
const empty = (text) => `<p class="muted none">${text}</p>`;
const nextId = (list) => Math.max(0, ...list.map((x) => x.id)) + 1;

const KINDS = { restock: ["Restock", "package-plus", "amber"], delivery: ["Pengiriman", "truck", "blue"], stock: ["Cek Stok", "clipboard", "green"], sales: ["Cek Sales", "chart", "red"] };
const STATUS = { urgent: ["Mendesak", "danger"], running: ["Berjalan", "info"], upcoming: ["Akan Datang", "warning"], done: ["Selesai", "success"] };
const TINTS = { tag: "blue", receipt: "amber", package: "green" };

const state = { revenue: "week", range: "week", metric: "orders", restock: "Aktif", calTab: "month", month: todayKey().slice(0, 7), taskTab: "month", day: todayKey() };

/* ---------- Pure rules ---------- */
export function latestProducts(log, count = 3) {
  const last = new Map();
  log.forEach((s) => { if (s.at > (last.get(s.product) ?? 0)) last.set(s.product, s.at); });
  return [...last].sort((a, b) => b[1] - a[1]).slice(0, count);
}
// Pinned open tasks, then other open tasks, then done; nearest date first inside each.
export const sortTasks = (list) => {
  const rank = (t) => (t.status === "done" ? 2 : t.pinned ? 0 : 1);
  return [...list].sort((a, b) => rank(a) - rank(b) || a.at.localeCompare(b.at));
};
const agendaOn = (key) => schedules.filter((s) => s.date === key || (s.weekly && key > s.date && weekday(key) === weekday(s.date)))
  .sort((a, b) => a.time.localeCompare(b.time));
const tasksOn = (key) => sortTasks(tasks.filter((t) => t.at.startsWith(key)));
const notesOn = (key) => calendarNotes.filter((n) => n.date === key);
// Smallest 1, 2, 2.5, 5 or 10 times a power of ten that holds the value.
export function niceMax(v) {
  if (v <= 0) return 4;
  const unit = 10 ** Math.floor(Math.log10(v));
  return [1, 2, 2.5, 5, 10].find((n) => n * unit >= v) * unit;
}
console.assert(latestProducts([{ product: "a", at: 1 }, { product: "b", at: 3 }, { product: "a", at: 5 }])[0][0] === "a", "latestProducts");
console.assert(sortTasks([{ at: "1", status: "done" }, { at: "3" }, { at: "2" }, { at: "4", pinned: true }]).map((t) => t.at).join("") === "4231", "sortTasks");
console.assert(niceMax(37) === 50 && niceMax(2100000) === 2500000 && niceMax(0) === 4, "niceMax");

/* ---------- Latest product activity ---------- */
function ago(at) {
  const minutes = Math.max(1, Math.round((Date.now() - at) / 60000));
  if (minutes < 60) return `${minutes} mnt lalu`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} jam lalu`;
  return `${Math.floor(minutes / 1440)} hari lalu`;
}
function stars(name) {
  const { rating, reviewCount } = products.find((p) => p.name === name) ?? {};
  if (!reviewCount) return '<span class="muted">Belum ada ulasan</span>';
  const s = rating.toLocaleString("id-ID", { minimumFractionDigits: 1 });
  return `<span role="img" aria-label="Nilai ${s} dari 5, berdasarkan ${reviewCount} ulasan pelanggan"><span class="star">★</span> ${s} (${reviewCount})</span>`;
}
function renderProducts() {
  const today = todayKey();
  const from = state.revenue === "week" ? weekStart(today) : `${getMonthKey(today)}-01`;
  $(".latest").innerHTML = latestProducts(sales).map(([name, at]) => {
    const p = productInfo[name];
    const total = sales.filter((s) => s.product === name && toKey(new Date(s.at)) >= from).reduce((sum, s) => sum + s.qty * p.price, 0);
    return `<article class="card"><a href="#products" data-act="product" data-id="${esc(name)}">
      <span class="item">${ico(p.icon, p.tint)}<span><h3>${name}</h3><small>${p.category} · ${time(new Date(at).toISOString(), ago(at))}</small></span></span>
      <dl class="facts"><div><dt>Harga satuan</dt><dd>${formatRupiah(p.price)}</dd></div>
      <div><dt>Omzet ${state.revenue === "week" ? "minggu ini" : "bulan ini"}</dt><dd>${formatRupiah(total)}</dd></div>
      <div><dt>Ulasan</dt><dd>${stars(name)}</dd></div></dl></a></article>`;
  }).join("");
}
export function recordSale(product, qty = 1) {
  sales.push({ product, qty, at: Date.now() });
  renderProducts();
}

/* ---------- Orders & revenue chart ---------- */
const plot = $(".bars");
const tip = $(".bars-tip");
let points = [], active = 0, maxima = {};

const sumDays = (from, days) => {
  const total = { orders: 0, revenue: 0 };
  for (let i = 0; i < days; i++) {
    const s = dayStats(addDays(from, i));
    total.orders += s.orders;
    total.revenue += s.revenue;
  }
  return total;
};
const daysIn = (year, month) => new Date(year, month + 1, 0).getDate();

function series() {
  const today = todayKey(), year = fromKey(today).getFullYear();
  if (state.range === "week") {
    return Array.from({ length: 7 }, (_, i) => {
      const key = addDays(weekStart(today), i);
      return { ...dayStats(key), iso: key, label: formatDate(key, { weekday: "short" }), title: longDate(key) };
    });
  }
  return Array.from({ length: 12 }, (_, m) => {
    const first = toKey(new Date(year, m, 1));
    return { ...sumDays(first, daysIn(year, m)), iso: getMonthKey(first), label: formatDate(first, { month: "short" }), title: formatDate(first, { month: "long", year: "numeric" }) };
  });
}
// This week or month so far, against the same stretch of the one before.
function change(metric) {
  const today = todayKey(), now = fromKey(today);
  let from, previous, span, earlier;
  if (state.range === "week") {
    from = weekStart(today);
    previous = addDays(from, -7);
    span = earlier = weekday(today) + 1;
  } else {
    from = `${getMonthKey(today)}-01`;
    previous = toKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
    span = now.getDate();
    earlier = Math.min(span, daysIn(now.getFullYear(), now.getMonth() - 1));
  }
  const before = sumDays(previous, earlier)[metric];
  return before ? Math.round((sumDays(from, span)[metric] / before - 1) * 100) : 0;
}

const METRICS = { orders: "Pesanan", revenue: "Omzet" };
function renderChart() {
  points = series();
  const today = todayKey();
  const current = state.range === "week" ? weekday(today) : fromKey(today).getMonth();
  active = current;
  const both = state.metric === "both";
  const shown = both ? ["revenue", "orders"] : [state.metric];
  maxima = Object.fromEntries(shown.map((m) => [m, niceMax(Math.max(...points.map((p) => p[m])))]));

  const ticks = (m) => [1, 0.75, 0.5, 0.25, 0].map((f) => `<span>${m === "revenue" ? formatCompactRupiah(maxima[m] * f) : Math.round(maxima[m] * f)}</span>`).join("");
  $(".axis-left").innerHTML = ticks(both ? "orders" : state.metric);
  $(".axis-right").innerHTML = both ? ticks("revenue") : "";
  $(".axis-right").hidden = !both;
  $(".chart-legend").hidden = !both;

  const period = state.range === "week" ? "minggu lalu" : "bulan lalu";
  $(".trend").innerHTML = shown.map((m) => {
    const diff = change(m);
    return `<span class="badge badge--${diff < 0 ? "danger" : "success"}">${both ? `${METRICS[m]} ` : ""}${diff > 0 ? "+" : ""}${diff}%</span>`;
  }).join(" ") + ` dibanding ${period}`;

  plot.querySelectorAll(".bar").forEach((b) => b.remove());
  points.forEach((p, i) => {
    const bar = document.createElement("button");
    bar.type = "button";
    bar.className = `bar${i === current ? " now" : ""}${both ? " pair" : ""}`;
    bar.setAttribute("aria-label", `${p.title}: ${p.orders} pesanan, omzet ${formatRupiah(p.revenue)}`);
    if (i === current) bar.setAttribute("aria-current", "date");
    bar.innerHTML = shown.map((m) => `<i class="bar-${m}" style="--h:${(p[m] / maxima[m]) * 100}%"></i>`).join("") + `<span>${p.label}</span>`;
    bar.addEventListener("pointerenter", () => showPoint(i));
    bar.addEventListener("focus", () => showPoint(i));
    plot.append(bar);
  });
  $(".bars-summary").textContent = `${state.range === "week" ? "Per hari minggu ini" : "Per bulan tahun ini"}. ` +
    points.map((p) => `${p.title}: ${p.orders} pesanan, ${formatRupiah(p.revenue)}`).join("; ");
  showPoint(active);
}
function showPoint(i) {
  active = i;
  const p = points[i];
  const shown = Object.keys(maxima);
  tip.innerHTML = `<strong>${time(p.iso, p.title)}</strong>${shown.includes("orders") ? `<span>${p.orders} pesanan</span>` : ""}${shown.includes("revenue") ? `<span>${formatRupiah(p.revenue)}</span>` : ""}`;
  const top = Math.max(...shown.map((m) => p[m] / maxima[m]));
  placeTip(tip, (i + 0.5) / points.length, 1 - top, (w, h) => [-w / 2, -h - 8], -52);
}
new ResizeObserver(() => points.length && showPoint(active)).observe(plot);

/* ---------- Agenda, restock ---------- */
const agendaRow = (s) => {
  const [kind, glyph, tint] = KINDS[s.kind];
  return `<li class="item">${ico(glyph, tint)}<div><strong>${esc(s.title)}</strong>
    <small>${esc(s.place || kind)} · ${time(s.time, s.time.replace(":", "."))}${s.weekly ? " · Tiap minggu" : ""}</small>
    ${s.note ? `<small class="peek">${esc(s.note)}</small>` : ""}</div>
    <button type="button" class="row-btn" data-act="agenda" data-id="${s.id}" aria-label="Buka detail ${esc(s.title)}">${icon("chevron")}</button></li>`;
};
function renderAgenda() {
  $(".agenda").innerHTML = agendaOn(todayKey()).map(agendaRow).join("") || `<li>${empty("Belum ada agenda hari ini.")}</li>`;
}
function renderRestocks() {
  const list = restocks.filter((r) => state.restock === "Semua" || r.status === state.restock);
  $(".restock-list").innerHTML = list.map((r) => {
    const eta = r.status === "Selesai" ? "Sudah diterima" : r.progress >= 60 ? `Menunggu penerimaan • ${r.etaDays} hari lagi` : `Estimasi tiba: ${r.etaDays} hari lagi`;
    return `<li class="restock"><div class="item">${ico(r.icon, r.tint)}<div><strong>${r.title}</strong><small>${r.supplier}</small></div></div>
      <small class="eta">${eta}</small>
      <div class="pct" role="progressbar" aria-label="Progres ${r.title}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${r.progress}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="9" pathLength="100" stroke-dasharray="${r.progress} 100"/></svg>Progres ${r.progress}%</div></li>`;
  }).join("") || `<li>${empty("Tidak ada restock.")}</li>`;
}

/* ---------- Tasks ---------- */
const taskRow = (t) => {
  const [label, tone] = STATUS[t.status];
  const done = t.status === "done", name = esc(t.title);
  return `<li class="task${done ? " done" : ""}">
    <input type="checkbox" data-act="check" data-id="${t.id}" ${done ? "checked" : ""} aria-label="Tandai selesai: ${name}">
    ${ico(t.icon, TINTS[t.icon])}
    <div><strong>${name}</strong><small>${time(t.at, `${formatDate(t.at.slice(0, 10), { day: "numeric", month: "short" })}, ${t.at.slice(11).replace(":", ".")}`)}</small>
      <span class="badge badge--${tone}">${label}</span></div>
    <button type="button" class="row-btn${t.pinned ? " pinned" : ""}" data-act="pin" data-id="${t.id}" aria-pressed="${t.pinned}" aria-label="Sematkan ${name}">${icon("pin")}</button>
    <button type="button" class="row-btn" data-act="task" data-id="${t.id}" aria-label="Ubah ${name}">${icon("pencil")}</button>
    <button type="button" class="row-btn" data-act="task-delete" data-id="${t.id}" aria-label="Hapus ${name}">${icon("trash")}</button></li>`;
};
function renderTasks() {
  const month = getMonthKey(todayKey());
  const mine = tasks.filter((t) => getMonthKey(t.at) === month);
  $(".task-card").innerHTML = sortTasks(mine).slice(0, 5).map(taskRow).join("") || `<li>${empty("Belum ada tugas bulan ini.")}</li>`;
  const tab = {
    month: mine,
    done: mine.filter((t) => t.status === "done"),
    archive: tasks.filter((t) => getMonthKey(t.at) < month),
  }[state.taskTab];
  $(".task-all").innerHTML = sortTasks(tab).map(taskRow).join("") || `<li>${empty("Tidak ada tugas di sini.")}</li>`;
}

/* ---------- Calendar ---------- */
const hasInfo = (key) => notesOn(key).length || tasksOn(key).length || agendaOn(key).length;
const mark = (key) => (calendarColors[key] ? `style="--mark:${calendarColors[key]}"` : "");
function gridDays(month) {
  const first = `${month}-01`;
  return Array.from({ length: 42 }, (_, i) => addDays(first, i - weekday(first)));
}
console.assert(gridDays("2026-12")[0] === "2026-11-30", "Monday-first grid");

function renderCalendar() {
  const today = todayKey();
  const first = `${state.month}-01`;
  $(".cal-title").textContent = formatDate(first, { month: "long", year: "numeric" });
  $(".cal-today").hidden = state.month === getMonthKey(today);
  $(".days").innerHTML = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((d) => `<span class="dow">${d}</span>`).join("") +
    gridDays(state.month).map((key) => {
      const classes = ["day", getMonthKey(key) !== state.month && "out", key === today && "today", calendarColors[key] && "marked"].filter(Boolean).join(" ");
      return `<button type="button" class="${classes}" ${mark(key)} data-act="day" data-id="${key}" ${key === today ? 'aria-current="date"' : ""}
        aria-label="${longDate(key)}${calendarColors[key] ? ", ditandai" : ""}${notesOn(key).length ? `, ${notesOn(key).length} catatan` : ""}">
        ${time(key, fromKey(key).getDate())}${hasInfo(key) ? '<i class="dot"></i>' : ""}</button>`;
    }).join("");

  const marked = [...new Set([...Object.keys(calendarColors), ...calendarNotes.map((n) => n.date)])].sort().reverse();
  $(".marked-list").innerHTML = marked.map((key) => {
    const notes = notesOn(key);
    return `<li><button type="button" data-act="day" data-id="${key}"><i class="ring" ${mark(key)}></i>
      <span><strong>${time(key, formatDate(key))}</strong><small>${notes.length ? esc(notes.at(-1).title) : "Tanpa catatan"}</small></span>
      <span class="badge badge--info">${notes.length} catatan</span></button></li>`;
  }).join("") || `<li>${empty("Belum ada tanggal yang ditandai.")}</li>`;

  $("#cal-month").hidden = state.calTab !== "month";
  $("#cal-marked").hidden = state.calTab !== "marked";
}

const calTip = $("#cal-tip");
function showCalTip(button) {
  const key = button.dataset.id, notes = notesOn(key);
  calTip.textContent = [longDate(key), `${dayStats(key).orders} pesanan · ${notes.length} catatan`, notes[0]?.title].filter(Boolean).join("\n");
  calTip.hidden = false;
  const box = button.getBoundingClientRect();
  const above = box.top - calTip.offsetHeight - 8;
  calTip.style.left = `${Math.max(8, Math.min(box.left + box.width / 2 - calTip.offsetWidth / 2, innerWidth - calTip.offsetWidth - 8))}px`;
  calTip.style.top = `${above < 8 ? box.bottom + 8 : above}px`;
}
["pointerover", "focusin"].forEach((type) => $(".days").addEventListener(type, (e) => {
  const day = e.target.closest(".day");
  if (day) showCalTip(day);
}));
["pointerleave", "focusout", "click"].forEach((type) => $(".days").addEventListener(type, () => { calTip.hidden = true; }));

/* ---------- Day detail ---------- */
const dayDialog = $("#day");
const noteForm = $("#note-form");
const colorForm = $("#color-form");

function renderDay() {
  const key = state.day, s = dayStats(key), quiet = !s.orders && !s.revenue && !s.expense;
  $("#day-title").innerHTML = time(key, longDate(key));
  $(".day-stats").innerHTML = quiet ? empty("Belum ada aktivitas") : [["Pesanan", s.orders], ["Omzet", formatRupiah(s.revenue)], ["Pengeluaran / Restock", formatRupiah(s.expense)]]
    .map(([name, value]) => `<div><dt>${name}</dt><dd>${value}</dd></div>`).join("");
  $(".day-tasks").innerHTML = tasksOn(key).map(taskRow).join("") || `<li>${empty("Tidak ada tugas pada tanggal ini.")}</li>`;
  $(".day-agenda").innerHTML = agendaOn(key).map(agendaRow).join("") || `<li>${empty("Tidak ada agenda pada tanggal ini.")}</li>`;
  $(".day-notes").innerHTML = notesOn(key).map((n) => `<li><div><strong>${esc(n.title)}</strong><p>${esc(n.content)}</p></div>
    <button type="button" class="row-btn" data-act="note" data-id="${n.id}" aria-label="Ubah catatan ${esc(n.title)}">${icon("pencil")}</button>
    <button type="button" class="row-btn" data-act="note-delete" data-id="${n.id}" aria-label="Hapus catatan ${esc(n.title)}">${icon("trash")}</button></li>`).join("") || `<li>${empty("Belum ada catatan.")}</li>`;
}
function resetNoteForm() {
  noteForm.reset();
  noteForm.dataset.id = "";
  noteForm.querySelector("[type=submit]").textContent = "+ Tambah Catatan";
}
function openDay(key) {
  state.day = key;
  state.month = getMonthKey(key);
  resetNoteForm();
  const color = calendarColors[key];
  colorForm.reset();
  colorForm.elements.custom.value = (color ?? "#2563eb").toLowerCase();
  $$('#color-form [name="preset"]').forEach((r) => { r.checked = r.value === color; });
  renderCalendar();
  renderDay();
  if (!dayDialog.open) dayDialog.showModal();
  dayDialog.scrollTop = 0;
}
colorForm.elements.custom.addEventListener("input", () => $$('#color-form [name="preset"]').forEach((r) => { r.checked = false; }));
colorForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const color = colorForm.querySelector('[name="preset"]:checked')?.value ?? colorForm.elements.custom.value;
  if (!/^#[0-9a-f]{6}$/i.test(color)) return;
  calendarColors[state.day] = color;
  render();
  say(`Warna disimpan untuk ${formatDate(state.day)}.`);
});
noteForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = noteForm.elements.title.value.trim(), content = noteForm.elements.content.value.trim();
  if (!title) return noteForm.elements.title.focus();
  const old = calendarNotes.find((n) => n.id === Number(noteForm.dataset.id));
  if (old) Object.assign(old, { title, content });
  else calendarNotes.push({ id: nextId(calendarNotes), date: state.day, title, content, createdAt: new Date().toISOString() });
  resetNoteForm();
  render();
  say("Catatan disimpan.");
});

/* ---------- Agenda and task forms ---------- */
const agendaForm = $("#agenda-form form");
function openAgenda(id) {
  const s = schedules.find((x) => x.id === id);
  agendaForm.reset();
  agendaForm.dataset.id = s?.id ?? "";
  $("#agenda-title").textContent = s ? "Detail Agenda" : "Tambah Agenda";
  if (s) ["title", "kind", "date", "time", "place", "note"].forEach((f) => { agendaForm.elements[f].value = s[f]; });
  else {
    agendaForm.elements.date.value = todayKey();
    agendaForm.elements.time.value = "09:00";
  }
  agendaForm.elements.weekly.checked = !!s?.weekly;
  agendaForm.querySelector("[data-act=agenda-delete]").hidden = !s;
  $("#agenda-form").showModal();
}
agendaForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = agendaForm.elements, title = f.title.value.trim();
  if (!title) return f.title.focus();
  const entry = { title, kind: f.kind.value, date: f.date.value, time: f.time.value, place: f.place.value.trim(), note: f.note.value.trim(), weekly: f.weekly.checked };
  const old = schedules.find((s) => s.id === Number(agendaForm.dataset.id));
  if (old) Object.assign(old, entry);
  else schedules.push({ id: nextId(schedules), ...entry });
  $("#agenda-form").close();
  render();
  say(`Agenda disimpan untuk ${formatDate(entry.date)}.`);
});

const taskForm = $("#task-form form");
function openTask(id) {
  const t = tasks.find((x) => x.id === id);
  taskForm.reset();
  taskForm.dataset.id = t?.id ?? "";
  $("#task-title").textContent = t ? "Ubah Tugas" : "Tambah Tugas";
  taskForm.elements.title.value = t?.title ?? "";
  taskForm.elements.at.value = t?.at ?? `${todayKey()}T09:00`;
  taskForm.elements.icon.value = t?.icon ?? "tag";
  taskForm.elements.status.value = t?.status ?? "upcoming";
  taskForm.elements.pinned.checked = !!t?.pinned;
  $("#task-form").showModal();
}
taskForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = taskForm.elements, title = f.title.value.trim();
  if (!title) return f.title.focus();
  const entry = { title, at: f.at.value, icon: f.icon.value, status: f.status.value, pinned: f.pinned.checked };
  const old = tasks.find((t) => t.id === Number(taskForm.dataset.id));
  if (old) Object.assign(old, entry);
  else tasks.push({ id: nextId(tasks), ...entry });
  $("#task-form").close();
  render();
  const elsewhere = getMonthKey(entry.at) !== getMonthKey(todayKey());
  say(elsewhere ? `Tugas disimpan untuk ${formatDate(entry.at.slice(0, 10))}. Lihat di Kalender.` : "Tugas disimpan.");
});

/* ---------- Delete confirmation ---------- */
let pending;
function confirmDelete(text, run) {
  $("#dash-confirm p").textContent = text;
  pending = run;
  $("#dash-confirm").showModal();
}
$("#dash-confirm form").addEventListener("submit", (e) => {
  e.preventDefault();
  pending?.();
  pending = null;
  $("#dash-confirm").close();
  render();
});
const remove = (list, id) => list.splice(list.findIndex((x) => x.id === id), 1);

function say(message) {
  $$(".dash-status").forEach((s) => { s.textContent = message; });
}

/* ---------- Events ---------- */
// Re-rendering replaces rows, so focus is put back on the same control in the same list.
function render() {
  const held = document.activeElement?.dataset?.act ? { ...document.activeElement.dataset, list: document.activeElement.closest("ul")?.className } : null;
  renderProducts();
  renderChart();
  renderAgenda();
  renderRestocks();
  renderTasks();
  renderCalendar();
  if (dayDialog.open) renderDay();
  if (held && document.activeElement === document.body) {
    const scope = held.list ? `.${held.list.split(" ")[0]} ` : "";
    $(`${scope}[data-act="${held.act}"][data-id="${held.id}"]`)?.focus();
  }
}

const byId = (list, id) => list.find((x) => x.id === Number(id));
const actions = {
  day: openDay,
  agenda: (id) => openAgenda(Number(id)),
  "agenda-new": () => openAgenda(),
  "agenda-delete": () => {
    const s = byId(schedules, agendaForm.dataset.id);
    confirmDelete(`Hapus agenda "${s.title}"?${s.weekly ? " Semua pengulangan mingguannya ikut terhapus." : ""} Tindakan ini permanen.`,
      () => { remove(schedules, s.id); $("#agenda-form").close(); });
  },
  task: (id) => openTask(Number(id)),
  "task-new": () => openTask(),
  "task-all": () => $("#task-list").showModal(),
  "task-delete": (id) => {
    const t = byId(tasks, id);
    confirmDelete(`Hapus tugas "${t.title}"? Tindakan ini permanen.`, () => remove(tasks, t.id));
  },
  pin: (id) => {
    const t = byId(tasks, id);
    t.pinned = !t.pinned;
    render();
  },
  check: (id) => {
    const t = byId(tasks, id);
    if (t.status === "done") t.status = t.before ?? "upcoming";
    else { t.before = t.status; t.status = "done"; }
    render();
  },
  note: (id) => {
    const n = byId(calendarNotes, id);
    noteForm.dataset.id = n.id;
    noteForm.elements.title.value = n.title;
    noteForm.elements.content.value = n.content;
    noteForm.querySelector("[type=submit]").textContent = "Simpan Perubahan";
    noteForm.elements.title.focus();
  },
  "note-delete": (id) => {
    const n = byId(calendarNotes, id);
    confirmDelete(`Hapus catatan "${n.title}"? Tindakan ini permanen.`, () => { remove(calendarNotes, n.id); resetNoteForm(); });
  },
  "color-delete": () => {
    delete calendarColors[state.day];
    $$('#color-form [name="preset"]').forEach((r) => { r.checked = false; });
    render();
    say("Warna dihapus.");
  },
  today: () => { state.month = getMonthKey(todayKey()); renderCalendar(); },
};
document.addEventListener("click", (e) => {
  const target = e.target.closest(".view.dash [data-act], .dash-dialog [data-act]");
  if (target) actions[target.dataset.act]?.(target.dataset.id);
});

// Segmented toggles and tabs: data-set="key" data-value="x" writes state[key].
$$("[data-set]").forEach((button) => button.addEventListener("click", () => {
  const { set, value } = button.dataset;
  state[set] = value;
  const attr = button.getAttribute("role") === "tab" ? "aria-selected" : "aria-pressed";
  $$(`[data-set="${set}"]`).forEach((b) => b.setAttribute(attr, b === button));
  if (set === "taskTab") $("#task-panel").setAttribute("aria-labelledby", button.id);
  render();
}));
$$(".dash [role=tablist], .dash-dialog [role=tablist]").forEach(tabKeys);
$("#dash-range").addEventListener("change", (e) => { state.range = e.target.value; renderChart(); });
$("#dash-restock-filter").addEventListener("change", (e) => { state.restock = e.target.value; renderRestocks(); });
$$("[data-step]").forEach((b) => b.addEventListener("click", () => {
  const first = fromKey(`${state.month}-01`);
  state.month = getMonthKey(toKey(new Date(first.getFullYear(), first.getMonth() + Number(b.dataset.step), 1)));
  renderCalendar();
}));

/* ---------- Routing: all pages share one shell; the URL hash picks which is shown ---------- */
const main = $("#main-content");
$(".skip-link").addEventListener("click", (e) => {
  e.preventDefault(); // the hash belongs to the router
  main.focus();
});

// A dialog hands focus back to its trigger; this covers a trigger that was re-rendered or removed meanwhile.
let opener;
main.addEventListener("click", (e) => {
  const button = e.target.closest("[data-act]");
  if (button) opener = { ...button.dataset };
}, true);
document.querySelectorAll("dialog").forEach((dialog) => dialog.addEventListener("close", () => setTimeout(() => {
  if (document.activeElement !== document.body || document.querySelector("dialog[open]") || !opener) return;
  const trigger = $(`.view:not([hidden]) [data-act="${opener.act}"][data-id="${opener.id}"]`);
  (trigger?.getClientRects().length ? trigger : main).focus(); // a hidden trigger cannot take focus
})));

const todayLine = () => {
  const key = todayKey();
  return time(key, longDate(key));
};
const englishToday = () => {
  const key = todayKey();
  return time(key, fromKey(key).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }));
};
// [view, tab name, heading, subtitle, language]
const pages = {
  dashboard: [".dash", "Dashboard", "Selamat datang kembali, Ferra", todayLine, "id"],
  report: [".report", "Laporan", "Sales Report", englishToday, "en"],
  products: [".catalog-page", "Produk", "Products", () => "Manage catalog, pricing, and inventory levels", "en"],
  consumer: [".consumer-page", "Pelanggan", "Consumer", () => "Understand buyer segments, retention, and purchase history", "en"],
  orders: [".orders-page", "Pesanan", "Pesanan", () => "Pesanan dan faktur", "id"],
  transactions: [".ledger-page", "Transaksi", "Transactions", () => "Track payments, supplier payouts, refunds, and cash flow", "en"],
  invoices: [".invoices-page", "Faktur", "Invoices", () => "Create, send, track, and print customer & supplier invoices", "en"],
  trash: [".trash-page", "Sampah", "Sampah", () => "Data yang dihapus disimpan 30 hari", "id"],
};
const pageKey = () => (pages[location.hash.slice(1)] ? location.hash.slice(1) : "dashboard");
function header() {
  const [, name, heading, subtitle, lang] = pages[pageKey()];
  $("h1").textContent = heading;
  $(".subtitle").innerHTML = subtitle();
  $(".page-header > div").lang = main.lang = lang;
  document.title = `DealDeck · ${name}`;
}
function route() {
  const key = pageKey();
  const [selector] = pages[key];
  Object.values(pages).forEach(([s]) => { $(s).hidden = s !== selector; });
  $$("dialog[open]").forEach((dialog) => dialog.close());
  calTip.hidden = true;
  header();
  main.scrollTop = 0;
  $$(".sidebar nav a").forEach((a) => {
    const on = a.getAttribute("href") === `#${key}`;
    a.classList.toggle("active", on);
    on ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  });
}
addEventListener("hashchange", route);
route();
render();

// Keeps "x mnt lalu" fresh, and rolls every date over at midnight.
let renderedDay = todayKey();
setInterval(() => {
  if (todayKey() === renderedDay) return renderProducts();
  renderedDay = todayKey();
  state.month = getMonthKey(renderedDay);
  header();
  render();
}, 60000);
