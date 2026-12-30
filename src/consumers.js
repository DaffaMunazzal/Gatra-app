import { consumers as seed, countries, retention, TODAY } from "./consumers-data.js";
import { esc, money, icon, downloadCsv, check, when } from "./shared.js";
import { placeTip } from "./main.js";

const PAGE_SIZE = 8;
const root = document.querySelector(".consumer-page");
const $ = (s) => root.querySelector(s);
const profile = document.querySelector("#profile");
const form = document.querySelector("#consumer-form");
const confirmBox = document.querySelector("#consumer-confirm");

let items = seed.map((c) => ({ ...c }));
const state = { q: "", segment: "All", country: "All", sort: "spent", view: "table", page: 1 };
const selected = new Set();

const segmentClass = { VIP: "badge--vip", Regular: "badge--success", New: "badge--new", "At Risk": "badge--danger" };
const orderClass = { Completed: "badge--success", Shipping: "badge--info", Pending: "badge--warning" };
const tints = { Electronic: "blue", Games: "green", Furniture: "amber" };
const initials = (n) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
const avatar = (c) => `<span class="face tint-${tints[c.category]}" aria-hidden="true">${esc(initials(c.name))}</span>`;
const badge = (c) => `<span class="badge ${segmentClass[c.segment]}">${c.segment}</span>`;
const date = (d) => d ? new Date(`${d}T00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";
const day = (d) => d ? when(d, date(d)) : "—";
const isActive = (c) => !!c.lastOrder && (new Date(TODAY) - new Date(c.lastOrder)) / 864e5 <= 30;
const sorters = {
  spent: (a, b) => b.spent - a.spent,
  orders: (a, b) => b.orders - a.orders,
  newest: (a, b) => b.since.localeCompare(a.since),
  name: (a, b) => a.name.localeCompare(b.name),
};
console.assert(initials("ava  thompson jr") === "AT" && isActive({ lastOrder: "2023-11-15" }) && !isActive({ lastOrder: "2023-11-14" }), "consumer helpers");

function visible() {
  const q = state.q.trim().toLowerCase();
  return items
    .filter((c) => (!q || `${c.name} ${c.email} ${c.city}`.toLowerCase().includes(q))
      && (state.segment === "All" || c.segment === state.segment)
      && (state.country === "All" || c.country === state.country))
    .sort(sorters[state.sort]);
}

function exportRows(rows) {
  downloadCsv("dealdeck-consumers.csv", [
    ["Name", "Email", "Phone", "City", "Country", "Segment", "Favorite Category", "Orders", "Total Spent", "Last Order"],
    ...rows.map((c) => [c.name, c.email, c.phone, c.city, c.country, c.segment, c.category, c.orders, c.spent, c.lastOrder ?? ""]),
  ]);
}

function summary() {
  const n = items.length;
  const share = (count) => (n ? Math.round((count / n) * 100) : 0);
  $("[data-kpi=total]").textContent = n.toLocaleString("en-US");
  $("[data-kpi=active]").textContent = items.filter(isActive).length;
  $("[data-kpi=repeat]").textContent = `${share(items.filter((c) => c.orders > 1).length)}%`;
  $("[data-kpi=spend]").textContent = money(n ? items.reduce((s, c) => s + c.spent, 0) / n : 0);

  $(".share-list").innerHTML = Object.entries(countries).map(([name, code]) => {
    const count = items.filter((c) => c.country === name).length;
    return `<li><button type="button" data-act="country" data-id="${name}" aria-pressed="${state.country === name}">
      <span class="face tint-blue">${code}</span><span class="row-body"><span class="spread-row"><strong>${name}</strong><small>${count} · ${share(count)}%</small></span>
      <span class="meter" aria-hidden="true"><i style="width:${share(count)}%"></i></span></span></button></li>`;
  }).join("");

  $(".ranked-list").innerHTML = [...items].sort(sorters.spent).slice(0, 3).map((c) => `<li><button type="button" data-act="view" data-id="${c.id}">
    ${avatar(c)}<span class="row-body"><strong>${esc(c.name)}</strong><small>${c.orders} orders</small></span><b>${money(c.spent)}</b></button></li>`).join("");
}

const act = (name, c, iconId, label) => `<button type="button" class="icon-btn" data-act="${name}" data-id="${c.id}" aria-label="${label} ${esc(c.name)}" title="${label}">${icon(iconId)}</button>`;

function table(rows) {
  const all = rows.every((c) => selected.has(c.id));
  return `<div class="table-wrap"><table class="catalog-table consumer-table"><caption class="sr-only">Consumers</caption><thead><tr>
    <th scope="col">${check("consumers-all", 'data-act="all" data-id="all"', "Select all on this page", all)}</th>
    <th scope="col">Consumer</th><th scope="col" class="c-location">Location</th><th scope="col">Segment</th><th scope="col" class="c-category">Fav. Category</th>
    <th scope="col" class="cell-number">Orders</th><th scope="col" class="cell-number">Total Spent</th><th scope="col" class="c-last">Last Order</th><th scope="col" class="cell-center">Actions</th></tr></thead><tbody>
    ${rows.map((c) => `<tr data-row="${c.id}" class="${selected.has(c.id) ? "picked" : ""}">
      <td>${check(`consumers-pick-${c.id}`, `data-act="pick" data-id="${c.id}"`, `Select ${esc(c.name)}`, selected.has(c.id))}</td>
      <th scope="row"><div class="item">${avatar(c)}<div><strong>${esc(c.name)}</strong><small>${esc(c.email)}</small><small class="alt-location">${esc(c.city)}, ${c.country}</small></div></div></th>
      <td class="c-location">${esc(c.city)}, ${c.country}</td>
      <td>${badge(c)}</td>
      <td class="c-category"><span class="chip">${c.category}</span></td>
      <td class="cell-number">${c.orders}</td>
      <td class="cell-number">${money(c.spent)}</td>
      <td class="c-last">${day(c.lastOrder)}</td>
      <td class="cell-center"><span class="row-actions">${act("view", c, "eye", "View")}${act("edit", c, "edit", "Edit")}${act("delete", c, "trash", "Delete")}</span></td></tr>`).join("")}
    </tbody></table></div>`;
}

function cards(rows) {
  return `<div class="profile-grid">${rows.map((c) => `<article class="card" data-row="${c.id}">
    <div class="item">${avatar(c)}<div><h3>${esc(c.name)}</h3><small>${esc(c.email)}</small></div></div>
    <div class="spread-row">${badge(c)}<small>${esc(c.city)}, ${c.country}</small></div>
    <dl class="facts"><div><dt>Total Spent</dt><dd>${money(c.spent)}</dd></div><div><dt>Orders</dt><dd>${c.orders}</dd></div></dl>
    <div class="spread-row"><small>Favorite</small><span class="chip">${c.category}</span></div>
    <div class="spread-row"><button type="button" class="btn" data-act="view" data-id="${c.id}" aria-label="View profile of ${esc(c.name)}">View Profile</button><button type="button" class="btn" data-act="edit" data-id="${c.id}" aria-label="Edit ${esc(c.name)}">Edit</button></div>
  </article>`).join("")}</div>`;
}

function render() {
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset : {};
  summary();
  const list = visible();
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  state.page = Math.min(state.page, pages);
  const start = (state.page - 1) * PAGE_SIZE;
  const rows = list.slice(start, start + PAGE_SIZE);

  $(".results").innerHTML = rows.length ? (state.view === "table" ? table : cards)(rows)
    : `<div class="empty"><strong>No consumers found</strong><p class="muted">Try another search or filter.</p><button type="button" class="btn btn--primary" data-act="reset" data-id="reset">Reset Filters</button></div>`;

  const page = (n, label, aria, off) => `<button type="button" data-act="page" data-id="${n}" aria-label="${aria}" ${off ? "disabled" : ""} ${label === state.page ? 'aria-current="page"' : ""}>${label}</button>`;
  $(".pager").innerHTML = `<span class="muted">Showing ${rows.length ? start + 1 : 0}–${start + rows.length} of ${list.length} consumers</span><nav aria-label="Consumer pages">
    ${page(state.page - 1, "‹", "Previous page", state.page === 1)}${Array.from({ length: pages }, (_, i) => page(i + 1, i + 1, `Page ${i + 1}`)).join("")}${page(state.page + 1, "›", "Next page", state.page === pages)}</nav>`;

  $("[data-status]").textContent = selected.size ? `${selected.size} selected` : list.length ? `${list.length} consumers` : "No consumers found";
  $(".bulk").hidden = !selected.size;
  $(".bulk strong").textContent = `${selected.size} selected`;
  root.querySelectorAll("[data-view]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.view === state.view));
  $("[name=country]").value = state.country;
  if (focused.act) $(`[data-act="${focused.act}"][data-id="${focused.id}"]`)?.focus();
}

// Changing what is listed drops the selection, so a bulk action never hits hidden rows.
function refilter() { selected.clear(); state.page = 1; render(); }

function openProfile(c) {
  profile.dataset.id = c.id;
  profile.querySelector(".profile-body").innerHTML = `
    <div class="item">${avatar(c)}<div><h2 class="dialog-title" id="profile-title">${esc(c.name)}</h2><span class="row-actions">${badge(c)}<span class="badge ${isActive(c) ? "badge--success" : "badge--warning"}">${isActive(c) ? "Active" : "Inactive"}</span></span></div>
      <button type="button" class="icon-btn" data-do="close" aria-label="Close">×</button></div>
    <dl class="contact">
      <div><dt>Email</dt><dd>${esc(c.email)} <button type="button" class="btn" data-do="copy">Copy</button></dd></div>
      <div><dt>Phone</dt><dd>${esc(c.phone || "—")}</dd></div>
      <div><dt>City / Country</dt><dd>${esc(c.city)}, ${c.country}</dd></div>
      <div><dt>Member Since</dt><dd>${day(c.since)}</dd></div>
    </dl>
    <dl class="trio"><div><dt>Total Spent</dt><dd>${money(c.spent)}</dd></div><div><dt>Orders</dt><dd>${c.orders}</dd></div><div><dt>Avg. Order Value</dt><dd>${money(c.orders ? c.spent / c.orders : 0)}</dd></div></dl>
    <div class="spread-row"><strong>Favorite Category</strong><span class="chip">${c.category}</span></div>
    <h3 class="section-title">Recent Orders</h3>
    <ul class="orders">${c.recent.map((o) => `<li><div><strong>${o.product}</strong><small>${o.id} · ${day(o.date)}</small></div><b>${money(o.amount)}</b><span class="badge ${orderClass[o.status]}">${o.status}</span></li>`).join("") || '<li class="muted">No orders yet.</li>'}</ul>
    <label class="note" for="consumer-note">Internal Notes<textarea id="consumer-note" rows="3" maxlength="500">${esc(c.notes)}</textarea></label>
    <div class="spread-row"><small role="status">${c.notedAt ? `Saved ${when(c.notedIso, esc(c.notedAt))}` : ""}</small><button type="button" class="btn" data-do="note">Save Note</button></div>
    <div class="dialog-actions"><button type="button" class="btn btn--danger" data-do="delete">Delete Consumer</button><button type="button" class="btn btn--primary" data-do="edit">Edit Consumer</button></div>`;
  if (!profile.open) profile.showModal();
}

function openForm(c) {
  const f = form.querySelector("form");
  f.reset();
  f.email.setCustomValidity("");
  form.dataset.id = c?.id ?? "";
  form.querySelector("h2").textContent = c ? "Edit Consumer" : "Add Consumer";
  if (c) for (const k of ["name", "email", "phone", "country", "city", "segment", "category", "notes"]) f[k].value = c[k];
  form.showModal();
}

function askDelete(ids) {
  confirmBox.ids = ids;
  confirmBox.querySelector("p").textContent = ids.length === 1
    ? `Delete ${items.find((c) => c.id === ids[0]).name}? This cannot be undone.`
    : `Delete ${ids.length} consumers? This cannot be undone.`;
  confirmBox.showModal();
}

const byId = (id) => items.find((c) => c.id === Number(id));

root.addEventListener("click", (e) => {
  const view = e.target.closest("[data-view]");
  if (view) { state.view = view.dataset.view; selected.clear(); return render(); }
  const b = e.target.closest("[data-act]");
  if (!b) {
    const row = e.target.closest("[data-row]");
    if (row && !e.target.closest("input, button, td:first-child")) openProfile(byId(row.dataset.row));
    return;
  }
  const { act: name, id } = b.dataset;
  if (name === "add") openForm();
  else if (name === "view") openProfile(byId(id));
  else if (name === "edit") openForm(byId(id));
  else if (name === "delete") askDelete([Number(id)]);
  else if (name === "bulk-delete") askDelete([...selected]);
  else if (name === "export") exportRows(visible());
  else if (name === "export-selected") exportRows(items.filter((c) => selected.has(c.id)));
  else if (name === "page") { state.page = Number(id); render(); }
  else if (name === "country") { state.country = state.country === id ? "All" : id; refilter(); }
  else if (name === "reset") {
    Object.assign(state, { q: "", segment: "All", country: "All" });
    $("[name=q]").value = ""; $("[name=segment]").value = "All";
    refilter();
  }
});

root.addEventListener("input", (e) => {
  const { name, value } = e.target;
  if (["q", "segment", "country", "sort"].includes(name)) { state[name] = value; refilter(); }
});

root.addEventListener("change", (e) => {
  const { act: name, id } = e.target.dataset;
  if (name === "pick") e.target.checked ? selected.add(Number(id)) : selected.delete(Number(id));
  else if (name === "all") root.querySelectorAll('[data-act="pick"]').forEach((box) => e.target.checked ? selected.add(Number(box.dataset.id)) : selected.delete(Number(box.dataset.id)));
  else if (e.target.name === "bulk-segment" && e.target.value) {
    items.forEach((c) => { if (selected.has(c.id)) c.segment = e.target.value; });
    e.target.value = "";
    selected.clear();
  } else if (e.target.name === "period") return chart();
  else return;
  render();
});

profile.addEventListener("click", async (e) => {
  const what = e.target.closest("[data-do]")?.dataset.do;
  if (!what) return;
  const c = byId(profile.dataset.id);
  if (what === "close") profile.close();
  else if (what === "copy") {
    const button = e.target;
    try { await navigator.clipboard.writeText(c.email); button.textContent = "Copied"; }
    catch { button.textContent = "Copy failed"; }
  } else if (what === "note") {
    c.notes = profile.querySelector("textarea").value.trim();
    const now = new Date();
    c.notedIso = now.toISOString();
    c.notedAt = now.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
    openProfile(c);
  } else {
    profile.close();
    what === "edit" ? openForm(c) : askDelete([c.id]);
  }
});

form.querySelector("form").addEventListener("submit", (e) => {
  const f = e.target;
  const id = Number(form.dataset.id) || Math.max(0, ...items.map((c) => c.id)) + 1;
  const email = f.email.value.trim();
  const taken = items.some((c) => c.id !== id && c.email.toLowerCase() === email.toLowerCase());
  f.email.setCustomValidity(taken ? "Another consumer uses this email." : "");
  if (!f.reportValidity()) return e.preventDefault();
  const old = byId(id);
  const next = {
    ...(old ?? { id, orders: 0, spent: 0, since: TODAY, lastOrder: null, recent: [], notedAt: "" }),
    email, name: f.elements.name.value.trim(), phone: f.phone.value.trim(), country: f.country.value,
    city: f.city.value.trim(), segment: f.segment.value, category: f.category.value, notes: f.notes.value.trim(),
  };
  items = old ? items.map((c) => (c.id === id ? next : c)) : [next, ...items];
  render();
});
form.querySelector("[name=email]").addEventListener("input", (e) => e.target.setCustomValidity(""));

confirmBox.querySelector("form").addEventListener("submit", (e) => {
  if (e.submitter.value !== "delete") return;
  items = items.filter((c) => !confirmBox.ids.includes(c.id));
  confirmBox.ids.forEach((id) => selected.delete(id));
  render();
});

// Retention chart
const plot = $(".bar-plot");
const tip = plot.querySelector(".tip");
let months = [];
let active = 0;
function show(i) {
  active = i;
  const [month, fresh, back] = months[i];
  tip.innerHTML = `<span class="tip-muted">${fresh}<small>New · ${month}</small></span><span class="tip-accent">${back}<small>Returning</small></span>`;
  placeTip(tip, (i + 0.5) / months.length, 1 - Math.max(fresh, back) / 140,
    (w, h) => [i >= months.length / 2 ? -w - 10 : 10, -h / 2]);
}
function chart() {
  months = $("[name=period]").value === "6" ? retention.slice(-6) : retention;
  plot.querySelectorAll(".month").forEach((b) => b.remove());
  plot.closest("figure").querySelector("figcaption").textContent =
    `New and returning buyers per month. ${months.map(([m, fresh, back]) => `${m}: ${fresh} new, ${back} returning`).join("; ")}.`;
  months.forEach(([month, fresh, back], i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "month";
    b.setAttribute("aria-label", `${month}: ${fresh} new, ${back} returning`);
    b.innerHTML = `<i style="--h:${(fresh / 140) * 100}%"></i><i style="--h:${(back / 140) * 100}%"></i><span>${month}</span>`;
    b.addEventListener("pointerenter", () => show(i));
    b.addEventListener("focus", () => show(i));
    plot.append(b);
  });
  show(months.length - 2); // last full month
}
chart();
new ResizeObserver(() => show(active)).observe(plot);
render();
