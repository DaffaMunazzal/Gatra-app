import { transactions as seed, suppliers, history } from "./transactions-data.js";
import { consumers, TODAY } from "./consumers-data.js";
import { esc, money, icon, downloadCsv, downloadFile, check, when, tabKeys } from "./shared.js";
import { placeTip } from "./main.js";

const PAGE_SIZE = 8;
const METHODS = { "Credit Card": "cart", "Bank Transfer": "report", "E-Wallet": "box", "Store Credit": "user" };
const root = document.querySelector(".ledger-page");
const $ = (s) => root.querySelector(s);
const drawer = document.querySelector("#receipt");
const form = document.querySelector("#tx-form");
const confirmBox = document.querySelector("#tx-confirm");

let items = seed.map((t) => ({ ...t }));
const state = { q: "", type: "All", status: "All", method: "All", sort: "newest", page: 1 };
const selected = new Set();

const statusClass = { Completed: "badge--success", Pending: "badge--warning", Failed: "badge--danger", Refunded: "badge--muted" };
const typeClass = { Income: "badge--success", Expense: "badge--muted", Refund: "badge--warning" };
const arrow = { Income: "↙", Expense: "↗", Refund: "↺" };
const byId = (id) => items.find((t) => t.id === id);
const signed = (t) => `${t.type === "Income" ? "+" : "-"}${money(t.amount)}`;
const date = (d) => new Date(`${d}T00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
const stamp = (t) => when(`${t.date}T${t.time}`, `${date(t.date)} · ${t.time}`);
const typeBadge = (t) => `<span class="badge ${typeClass[t.type]}"><span aria-hidden="true">${arrow[t.type]}</span> ${t.type}</span>`;
const statusBadge = (t) => `<span class="badge ${statusClass[t.status]}">${t.status}</span>`;
const initials = (n) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
const face = (t) => `<span class="face tint-${t.party in suppliers ? "amber" : "blue"}" aria-hidden="true">${esc(initials(t.party))}</span>`;
const total = (list) => Math.round(list.reduce((s, t) => s + t.amount, 0) * 100) / 100;

// Money that actually moved. A refunded sale was still received; its refund entry takes it back out.
function isSettled(t, all) {
  if (t.status === "Completed") return true;
  if (t.status !== "Refunded") return false;
  return t.type === "Refund" || (t.type === "Income" && all.some((r) => r.refundOf === t.id));
}
function summarise(all) {
  const settled = all.filter((t) => isSettled(t, all));
  const of = (type) => total(settled.filter((t) => t.type === type));
  const gross = of("Income"), expenses = of("Expense"), refunds = of("Refund");
  const net = Math.round((gross - expenses - refunds) * 100) / 100;
  const fees = settled.reduce((s, t) => s + t.fee, 0);
  return { settled, gross, expenses, net, available: net - fees };
}
{ // self-check: a full refund leaves the net where it was before the sale
  const sale = { id: "a", type: "Income", amount: 100, fee: 0, status: "Refunded" };
  const back = { id: "b", type: "Refund", amount: 100, fee: 0, status: "Completed", refundOf: "a" };
  console.assert(summarise([sale, back]).net === 0 && summarise([sale]).net === 0, "refund math");
}

function visible() {
  const q = state.q.trim().toLowerCase();
  const key = (t) => `${t.date} ${t.time} ${t.id}`;
  const sorters = {
    newest: (a, b) => key(b).localeCompare(key(a)), oldest: (a, b) => key(a).localeCompare(key(b)),
    high: (a, b) => b.amount - a.amount, low: (a, b) => a.amount - b.amount,
  };
  return items
    .filter((t) => (!q || `${t.id} ${t.party} ${t.ref}`.toLowerCase().includes(q))
      && ["type", "status", "method"].every((k) => state[k] === "All" || t[k] === state[k]))
    .sort(sorters[state.sort]);
}

function exportRows(rows) {
  downloadCsv("dealdeck-transactions.csv", [
    ["Transaction ID", "Date", "Time", "Type", "Party", "Reference", "Description", "Category", "Method", "Amount", "Fee", "Status", "Notes"],
    ...rows.map((t) => [t.id, t.date, t.time, t.type, t.party, t.ref, t.item, t.category, t.method, t.type === "Income" ? t.amount : -t.amount, t.fee, t.status, t.notes]),
  ]);
}

function summary() {
  const s = summarise(items);
  const pending = items.filter((t) => t.status === "Pending");
  const clearing = total(pending.filter((t) => t.type === "Income"));
  $("[data-kpi=gross]").textContent = money(s.gross);
  $("[data-kpi=expenses]").textContent = money(s.expenses);
  $("[data-kpi=net]").textContent = money(s.net);
  $("[data-kpi=pending]").textContent = money(total(pending));
  $(".pending-count").textContent = `${pending.length} pending`;

  const volume = total(s.settled);
  $(".share-list").innerHTML = Object.entries(METHODS).map(([name, ic]) => {
    const sum = total(s.settled.filter((t) => t.method === name));
    const share = volume ? Math.round((sum / volume) * 100) : 0;
    return `<li><button type="button" data-act="method" data-id="${name}" aria-pressed="${state.method === name}">
      <span class="face tint-blue">${icon(ic)}</span><span class="row-body"><span class="spread-row"><strong>${name}</strong><small>${money(sum)} • ${share}%</small></span>
      <span class="meter" aria-hidden="true"><i style="width:${share}%"></i></span></span></button></li>`;
  }).join("");

  const received = s.gross, all = received + clearing;
  const settledShare = all ? Math.round((received / all) * 100) : 0;
  $(".balance").textContent = money(s.available);
  $(".clearing").innerHTML = `Next payout ${when("2023-12-18", "18 Dec 2023")} · ${money(clearing)} pending clearance`;
  $(".settle i").style.width = `${settledShare}%`;
  $(".settle").setAttribute("aria-valuenow", settledShare);
  $(".settle-label").textContent = `${settledShare}% of incoming volume settled`;

  root.querySelectorAll("[data-type]").forEach((b) => {
    const type = b.dataset.type;
    b.setAttribute("aria-selected", state.type === type);
    b.tabIndex = state.type === type ? 0 : -1;
    b.querySelector("small").textContent = type === "All" ? items.length : items.filter((t) => t.type === type).length;
  });
}

const act = (name, t, iconId, label) => `<button type="button" class="icon-btn" data-act="${name}" data-id="${t.id}" aria-label="${label} ${t.id}" title="${label}">${icon(iconId)}</button>`;

function table(rows) {
  const all = rows.every((t) => selected.has(t.id));
  return `<div class="table-wrap"><table class="catalog-table ledger-table"><caption class="sr-only">Transactions</caption><thead><tr>
    <th scope="col">${check("tx-all", 'data-act="all" data-id="all"', "Select all on this page", all)}</th>
    <th scope="col">Transaction ID</th><th scope="col">Party / Description</th><th scope="col" class="c-type">Type</th><th scope="col" class="c-method">Method</th>
    <th scope="col" class="cell-number">Amount</th><th scope="col">Status</th><th scope="col" class="actions">Actions</th></tr></thead><tbody>
    ${rows.map((t) => `<tr data-row="${t.id}" class="${selected.has(t.id) ? "picked" : ""}">
      <td>${check(`tx-pick-${t.id}`, `data-act="pick" data-id="${t.id}"`, `Select ${t.id}`, selected.has(t.id))}</td>
      <th scope="row"><strong class="code">${t.id}</strong><small class="sub">${stamp(t)}</small></th>
      <td><div class="item">${face(t)}<div><strong>${esc(t.party)}</strong><small>${esc([t.ref, t.item].filter(Boolean).join(" • "))}</small><small class="alt-type">${t.type}</small><small class="alt-method">${t.method}</small></div></div></td>
      <td class="c-type">${typeBadge(t)}</td>
      <td class="c-method"><span class="chip">${t.method}</span></td>
      <td class="cell-number ${t.type === "Income" ? "money-in" : "money-out"}">${signed(t)}</td>
      <td>${statusBadge(t)}</td>
      <td class="actions"><span class="row-actions">${act("view", t, "eye", "View receipt")}${act("edit", t, "edit", "Edit")}${act("delete", t, "trash", "Delete")}</span></td></tr>`).join("")}
    </tbody></table></div>`;
}

function render() {
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset : {};
  summary();
  chart();
  const list = visible();
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  state.page = Math.min(state.page, pages);
  const start = (state.page - 1) * PAGE_SIZE;
  const rows = list.slice(start, start + PAGE_SIZE);

  $(".results").innerHTML = rows.length ? table(rows)
    : `<div class="empty"><strong>No transactions found</strong><p class="muted">Try another search or filter.</p><button type="button" class="btn btn--primary" data-act="reset" data-id="reset">Reset Filters</button></div>`;

  const page = (n, label, aria, off) => `<button type="button" data-act="page" data-id="${n}" aria-label="${aria}" ${off ? "disabled" : ""} ${label === state.page ? 'aria-current="page"' : ""}>${label}</button>`;
  $(".pager").innerHTML = `<span class="muted">Showing ${rows.length ? start + 1 : 0}–${start + rows.length} of ${list.length} transactions</span><nav aria-label="Transaction pages">
    ${page(state.page - 1, "‹", "Previous page", state.page === 1)}${Array.from({ length: pages }, (_, i) => page(i + 1, i + 1, `Page ${i + 1}`)).join("")}${page(state.page + 1, "›", "Next page", state.page === pages)}</nav>`;

  $("[data-status]").textContent = selected.size ? `${selected.size} selected` : list.length ? `${list.length} transactions` : "No transactions found";
  $(".bulk").hidden = !selected.size;
  $(".bulk strong").textContent = `${selected.size} selected`;
  $("[name=method]").value = state.method;
  if (focused.act) $(`[data-act="${focused.act}"][data-id="${focused.id}"]`)?.focus();
}

// Changing what is listed drops the selection, so a bulk action never hits hidden rows.
function refilter() { selected.clear(); state.page = 1; render(); }

function openReceipt(t) {
  drawer.dataset.id = t.id;
  const supplier = t.party in suppliers;
  const contact = suppliers[t.party] ?? consumers.find((c) => c.name === t.party)?.email ?? "—";
  const subtotal = t.amount / (1 + t.taxRate);
  const net = t.type === "Income" ? t.amount - t.fee : t.amount + t.fee;
  const last = { Completed: "Settled", Pending: "Pending", Failed: "Failed", Refunded: "Refunded" }[t.status];
  const steps = [["Initiated", true], ["Processed", t.status === "Completed" || t.status === "Refunded"], [last, t.status !== "Pending"]];
  const line = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
  drawer.querySelector(".profile-body").innerHTML = `
    <div class="item"><div><h2 class="dialog-title" id="receipt-title">${t.id}</h2><span class="row-actions">${statusBadge(t)}${typeBadge(t)}</span></div>
      <button type="button" class="icon-btn" data-do="close" aria-label="Close">×</button></div>
    <div><p class="receipt-amount ${t.type === "Income" ? "money-in" : "money-out"}">${signed(t)}</p><small>${stamp(t)}</small></div>
    <dl class="contact">
      ${line(supplier ? "Supplier" : "Consumer", esc(t.party))}
      ${line("Contact", esc(contact))}
      ${line("Order / Invoice", `${esc(t.ref || "—")} ${t.ref ? `<button type="button" class="btn" data-do="copy" data-text="${esc(t.ref)}">Copy</button>` : ""}`)}
      ${line("Transaction ID", `${t.id} <button type="button" class="btn" data-do="copy" data-text="${t.id}">Copy</button>`)}
    </dl>
    <dl class="contact contact--boxed">
      ${line("Subtotal", money(subtotal))}${line("Platform / Processing Fee", money(t.fee))}${line("Tax (included)", money(t.amount - subtotal))}
      ${line("<b>Net Total</b>", `<b>${money(net)}</b>`)}${line(t.method, `•••• ${t.card}`)}
    </dl>
    <ol class="timeline">${steps.map(([name, done]) => `<li class="${done ? "done" : ""}">${name}</li>`).join("")}</ol>
    <label class="note" for="tx-note">Note / Memo<textarea id="tx-note" rows="3" maxlength="500">${esc(t.notes)}</textarea></label>
    <div class="spread-row"><small role="status"></small><button type="button" class="btn" data-do="note">Save Note</button></div>
    <div class="dialog-actions wrap">
      ${t.status === "Pending" ? '<button type="button" class="btn btn--primary" data-do="complete">Mark Completed</button>' : ""}
      ${t.type === "Income" && t.status === "Completed" ? '<button type="button" class="btn" data-do="refund">Issue Refund</button>' : ""}
      <button type="button" class="btn" data-do="download">Download Receipt</button>
      <button type="button" class="btn" data-do="edit">Edit</button>
      <button type="button" class="btn btn--danger" data-do="delete">Delete</button>
    </div>`;
  if (!drawer.open) drawer.showModal();
}

function receiptText(t) {
  const subtotal = t.amount / (1 + t.taxRate);
  return ["DealDeck Receipt", "================", `Transaction:  ${t.id}`, `Date:         ${date(t.date)} ${t.time}`,
    `Type:         ${t.type}`, `Status:       ${t.status}`, `Party:        ${t.party}`, `Reference:    ${t.ref || "-"}`,
    `Description:  ${t.item || "-"}`, `Method:       ${t.method} **** ${t.card}`, "",
    `Subtotal:     ${money(subtotal)}`, `Fee:          ${money(t.fee)}`, `Tax:          ${money(t.amount - subtotal)}`,
    `Net Total:    ${money(t.type === "Income" ? t.amount - t.fee : t.amount + t.fee)}`].join("\r\n");
}

const nextId = () => `TX-2023-${String(Math.max(0, ...items.map((t) => Number(t.id.slice(-4)))) + 1).padStart(4, "0")}`;
const nowTime = () => new Date().toTimeString().slice(0, 5);

function refund(t) {
  const id = nextId();
  items = [{ ...t, id, type: "Refund", status: "Completed", date: TODAY, time: nowTime(), item: `Refund · ${t.item}`, fee: 0, notes: "", refundOf: t.id }, ...items];
  t.status = "Refunded";
}

// Deleting a sale takes its refund with it; deleting a refund puts the sale back.
function remove(ids) {
  const gone = new Set(ids);
  items.filter((t) => gone.has(t.refundOf)).forEach((t) => gone.add(t.id));
  items.filter((t) => gone.has(t.id) && t.refundOf).forEach((t) => {
    const sale = byId(t.refundOf);
    if (sale?.status === "Refunded") sale.status = "Completed";
  });
  items = items.filter((t) => !gone.has(t.id));
  gone.forEach((id) => selected.delete(id));
}

function askDelete(ids) {
  confirmBox.ids = ids;
  const linked = items.filter((t) => ids.includes(t.refundOf) && !ids.includes(t.id)).length;
  confirmBox.querySelector("p").textContent = `Delete ${ids.length === 1 ? ids[0] : `${ids.length} transactions`}?${linked ? ` ${linked} linked refund will be deleted too.` : ""} This cannot be undone.`;
  confirmBox.showModal();
}

function openForm(t) {
  const f = form.querySelector("form");
  f.reset();
  form.dataset.id = t?.id ?? "";
  form.querySelector("h2").textContent = t ? "Edit Transaction" : "Record Transaction";
  f.elements.date.value = TODAY;
  if (t) for (const k of ["type", "party", "ref", "category", "method", "amount", "fee", "date", "status", "notes"]) f.elements[k].value = t[k];
  form.showModal();
}

tabKeys($("[role=tablist]"));

root.addEventListener("click", (e) => {
  const tab = e.target.closest("[data-type]");
  if (tab) { state.type = tab.dataset.type; return refilter(); }
  const b = e.target.closest("[data-act]");
  if (!b) {
    const row = e.target.closest("[data-row]");
    if (row && !e.target.closest("input, button, td:first-child")) openReceipt(byId(row.dataset.row));
    return;
  }
  const { act: name, id } = b.dataset;
  if (name === "add") openForm();
  else if (name === "view") openReceipt(byId(id));
  else if (name === "edit") openForm(byId(id));
  else if (name === "delete") askDelete([id]);
  else if (name === "bulk-delete") askDelete([...selected]);
  else if (name === "bulk-complete") {
    items.forEach((t) => { if (selected.has(t.id) && t.status === "Pending") t.status = "Completed"; });
    selected.clear();
    render();
  } else if (name === "export") exportRows(visible());
  else if (name === "export-selected") exportRows(items.filter((t) => selected.has(t.id)));
  else if (name === "page") { state.page = Number(id); render(); }
  else if (name === "method") { state.method = state.method === id ? "All" : id; refilter(); }
  else if (name === "reset") {
    Object.assign(state, { q: "", type: "All", status: "All", method: "All" });
    $("[name=q]").value = ""; $("[name=status]").value = "All";
    refilter();
  }
});

root.addEventListener("input", (e) => {
  const { name, value } = e.target;
  if (["q", "status", "method", "sort"].includes(name)) { state[name] = value; refilter(); }
});

root.addEventListener("change", (e) => {
  const { act: name, id } = e.target.dataset;
  if (name === "pick") e.target.checked ? selected.add(id) : selected.delete(id);
  else if (name === "all") root.querySelectorAll('[data-act="pick"]').forEach((box) => e.target.checked ? selected.add(box.dataset.id) : selected.delete(box.dataset.id));
  else if (e.target.name === "period") return chart();
  else return;
  render();
});

drawer.addEventListener("click", async (e) => {
  const button = e.target.closest("[data-do]");
  if (!button) return;
  const what = button.dataset.do;
  const t = byId(drawer.dataset.id);
  if (what === "close") drawer.close();
  else if (what === "copy") {
    try { await navigator.clipboard.writeText(button.dataset.text); button.textContent = "Copied"; }
    catch { button.textContent = "Copy failed"; }
  } else if (what === "note") {
    t.notes = drawer.querySelector("textarea").value.trim();
    drawer.querySelector("[role=status]").textContent = "Saved";
  } else if (what === "complete" || what === "refund") {
    what === "refund" ? refund(t) : (t.status = "Completed");
    render();
    openReceipt(t);
  } else if (what === "download") downloadFile(`${t.id}.txt`, receiptText(t), "text/plain");
  else {
    drawer.close();
    what === "edit" ? openForm(t) : askDelete([t.id]);
  }
});

form.querySelector("form").addEventListener("submit", (e) => {
  const f = e.target;
  if (!f.reportValidity()) return e.preventDefault();
  const v = (k) => f.elements[k].value.trim();
  const old = byId(form.dataset.id);
  const id = old?.id ?? nextId();
  const next = {
    ...(old ?? { id, time: nowTime(), item: v("category"), taxRate: 0, card: id.slice(-4), refundOf: "" }),
    type: v("type"), party: v("party"), ref: v("ref"), category: v("category"), method: v("method"),
    amount: Number(v("amount")), fee: Number(v("fee") || 0), date: v("date"), status: v("status"), notes: v("notes"),
  };
  items = old ? items.map((t) => (t.id === id ? next : t)) : [next, ...items];
  render();
});

confirmBox.querySelector("form").addEventListener("submit", (e) => {
  if (e.submitter.value !== "delete") return;
  remove(confirmBox.ids);
  render();
});

document.querySelector("#parties").innerHTML = [...consumers.map((c) => c.name), ...Object.keys(suppliers)].map((n) => `<option value="${esc(n)}">`).join("");

// Cash flow chart: history plus whatever the ledger holds for each month.
const plot = $(".bar-plot");
const tip = plot.querySelector(".tip");
let months = [];
let max = 1;
let active = 0;
function show(i) {
  active = i;
  const [month, income, expense] = months[i];
  tip.innerHTML = `<span class="tip-accent">${money(income)}<small>Income · ${month}</small></span><span class="tip-muted">${money(expense)}<small>Expenses</small></span><span>${money(income - expense)}<small>Net</small></span>`;
  placeTip(tip, (i + 0.5) / months.length, 1 - Math.max(income, expense) / max,
    (w, h) => [i >= months.length / 2 ? -w - 10 : 10, -h / 2]);
}
function chart() {
  const { settled } = summarise(items);
  const all = history.map(([month, income, expense], m) => {
    const live = settled.filter((t) => t.date.startsWith(`2023-${String(m + 1).padStart(2, "0")}`));
    return [month, income + total(live.filter((t) => t.type === "Income")), expense + total(live.filter((t) => t.type === "Expense"))];
  });
  months = $("[name=period]").value === "6" ? all.slice(-6) : all;
  max = Math.max(4000, Math.ceil(Math.max(...months.map(([, a, b]) => Math.max(a, b))) / 4000) * 4000);
  $(".y").innerHTML = [4, 3, 2, 1, 0].map((n) => `<span>${(max * n) / 4000}K</span>`).join("");
  plot.querySelectorAll(".month").forEach((b) => b.remove());
  plot.closest("figure").querySelector("figcaption").textContent =
    `Income and expenses per month. ${months.map(([m, a, b]) => `${m}: income ${money(a)}, expenses ${money(b)}`).join("; ")}.`;
  months.forEach(([month, income, expense], i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "month";
    b.setAttribute("aria-label", `${month}: income ${money(income)}, expenses ${money(expense)}`);
    b.innerHTML = `<i style="--h:${(income / max) * 100}%"></i><i style="--h:${(expense / max) * 100}%"></i><span>${month}</span>`;
    b.addEventListener("pointerenter", () => show(i));
    b.addEventListener("focus", () => show(i));
    plot.append(b);
  });
  show(Math.min(active, months.length - 1));
}
active = 10;
render();
new ResizeObserver(() => show(active)).observe(plot);
