import { invoices as seed, history } from "./invoices-data.js";
import { consumers, TODAY } from "./consumers-data.js";
import { suppliers } from "./transactions-data.js";
import { products } from "./products-data.js";
import { esc, money, icon, downloadCsv, check, tabKeys } from "./shared.js";
import { placeTip } from "./main.js";

const PAGE_SIZE = 8;
const root = document.querySelector(".invoices-page");
const $ = (s) => root.querySelector(s);
const preview = document.querySelector("#invoice-preview");
const builder = document.querySelector("#invoice-form");
const form = builder.querySelector("form");
const confirmBox = document.querySelector("#invoice-confirm");
const toastBox = document.querySelector("#toast");
const printArea = document.querySelector("#print-area");

const emailOf = (name) => suppliers[name] ?? consumers.find((c) => c.name === name)?.email ?? "";
let items = seed.map((v) => ({ ...v, email: v.email || emailOf(v.party) }));
const state = { q: "", status: "All", type: "All", sort: "newest", page: 1 };
const selected = new Set();

const cents = (n) => Math.round(n * 100) / 100;
function totals({ lines, discount, taxRate }) {
  const subtotal = cents(lines.reduce((s, l) => s + l.qty * l.price, 0));
  const tax = cents(Math.max(0, subtotal - discount) * (taxRate / 100));
  return { subtotal, tax, total: cents(Math.max(0, subtotal - discount) + tax) };
}
const total = (v) => totals(v).total;
const sum = (list) => cents(list.reduce((s, v) => s + total(v), 0));
const days = (iso) => Math.round((new Date(iso) - new Date(TODAY)) / 864e5);
const statusOf = (v) => v.status === "Sent" && days(v.due) < 0 ? "Overdue" : v.status;
const statusClass = { Paid: "badge--success", Sent: "badge--info", Overdue: "badge--danger", Draft: "badge--draft", Cancelled: "badge--muted" };
console.assert(total({ lines: [{ qty: 2, price: 50 }], discount: 10, taxRate: 10 }) === 99, "invoice totals");
console.assert(statusOf({ status: "Sent", due: "2023-12-14" }) === "Overdue" && statusOf({ status: "Sent", due: TODAY }) === "Sent", "overdue");

const byId = (id) => items.find((v) => v.id === id);
const role = (v) => v.type === "Supplier Purchase" ? "Supplier" : "Customer";
const dateText = (d) => new Date(`${d}T00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
const time = (d) => `<time datetime="${d}">${dateText(d)}</time>`;
const badge = (v) => `<span class="badge ${statusClass[statusOf(v)]}">${statusOf(v)}</span>`;
const face = (v) => `<span class="face tint-${role(v) === "Supplier" ? "amber" : "blue"}" aria-hidden="true">${esc(v.party.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase())}</span>`;
function dueLabel(v) {
  if (v.status !== "Sent") return "";
  const d = days(v.due);
  if (d < 0) return `${-d} day${d === -1 ? "" : "s"} overdue`;
  return d === 0 ? "Due today" : `Due in ${d} day${d === 1 ? "" : "s"}`;
}
const unpaid = (v) => v.status === "Sent";
const payable = (v) => v.status === "Sent" || v.status === "Draft";

function toast(message) {
  toastBox.textContent = message;
  // Re-opening puts the toast above any modal that is showing.
  if (toastBox.matches(":popover-open")) toastBox.hidePopover();
  toastBox.showPopover();
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => toastBox.hidePopover(), 3000);
}

function visible() {
  const q = state.q.trim().toLowerCase();
  const sorters = {
    newest: (a, b) => `${b.issued}${b.id}`.localeCompare(`${a.issued}${a.id}`),
    due: (a, b) => (unpaid(b) - unpaid(a)) || a.due.localeCompare(b.due),
    high: (a, b) => total(b) - total(a), low: (a, b) => total(a) - total(b),
  };
  return items
    .filter((v) => (!q || `${v.id} ${v.party} ${v.email} ${v.tx}`.toLowerCase().includes(q))
      && (state.status === "All" || statusOf(v) === state.status)
      && (state.type === "All" || v.type === state.type))
    .sort(sorters[state.sort]);
}

function exportRows(rows) {
  downloadCsv("dealdeck-invoices.csv", [
    ["Invoice ID", "Type", "Party", "Email", "Issued", "Due", "TX Ref", "Summary", "Subtotal", "Discount", "Tax", "Total", "Status"],
    ...rows.map((v) => { const t = totals(v); return [v.id, v.type, v.party, v.email, v.issued, v.due, v.tx, v.summary, t.subtotal, v.discount, t.tax, t.total, statusOf(v)]; }),
  ]);
}

function summary() {
  const of = (s) => items.filter((v) => statusOf(v) === s);
  for (const [key, list] of [["invoiced", items.filter((v) => v.status !== "Cancelled")], ["paid", of("Paid")], ["sent", of("Sent")], ["overdue", of("Overdue")]]) {
    $(`[data-kpi=${key}]`).textContent = money(sum(list));
    const pill = $(`[data-count=${key}]`);
    if (pill) pill.textContent = `${list.length} ${key}`;
  }
  const urgent = items.filter(unpaid).sort((a, b) => a.due.localeCompare(b.due));
  $(".due-count").textContent = `${urgent.length} unpaid`;
  $(".ranked-list").innerHTML = urgent.slice(0, 3).map((v) => `<li><button type="button" data-act="view" data-id="${v.id}" aria-label="Preview ${v.id}">
    ${face(v)}<span class="row-body"><strong>${v.id} · ${esc(v.party)}</strong><small>${dueLabel(v)}</small></span><b>${money(total(v))}</b></button></li>`).join("")
    || "<li><small>Nothing is awaiting payment.</small></li>";
  root.querySelectorAll("[role=tab]").forEach((tab) => {
    const s = tab.dataset.status, on = state.status === s;
    tab.setAttribute("aria-selected", on);
    tab.tabIndex = on ? 0 : -1;
    tab.querySelector("small").textContent = s === "All" ? items.length : of(s).length;
  });
}

const act = (name, v, iconId, label) => `<button type="button" class="icon-btn" data-act="${name}" data-id="${v.id}" aria-label="${label} ${v.id}" title="${label}">${icon(iconId)}</button>`;

function table(rows) {
  const all = rows.every((v) => selected.has(v.id));
  return `<div class="table-wrap"><table class="catalog-table ledger-table invoice-table"><caption class="sr-only">Invoices</caption><thead><tr>
    <th scope="col">${check("invoices-all", 'data-act="all" data-id="all"', "Select all on this page", all)}</th>
    <th scope="col">Invoice ID</th><th scope="col">Bill To / From</th><th scope="col" class="c-ref">Reference</th><th scope="col" class="c-due">Due Date</th>
    <th scope="col" class="cell-number">Amount</th><th scope="col">Status</th><th scope="col" class="actions">Actions</th></tr></thead><tbody>
    ${rows.map((v) => `<tr data-row="${v.id}" class="${selected.has(v.id) ? "picked" : ""}">
      <td>${check(`invoices-pick-${v.id}`, `data-act="pick" data-id="${v.id}"`, `Select ${v.id}`, selected.has(v.id))}</td>
      <th scope="row"><strong class="code">${v.id}</strong><small class="sub">${time(v.issued)}</small></th>
      <td><div class="item">${face(v)}<div><strong>${esc(v.party)}</strong><small>${role(v)}</small><small class="alt-ref">${esc([v.tx, v.summary].filter(Boolean).join(" · "))}</small><small class="alt-due">Due ${time(v.due)}</small></div></div></td>
      <td class="c-ref"><span class="code">${v.tx || "—"}</span><small class="sub">${esc(v.summary)}</small></td>
      <td class="c-due">${time(v.due)}${unpaid(v) && days(v.due) < 0 ? '<small class="sub due-late">Overdue</small>' : unpaid(v) && days(v.due) <= 3 ? '<small class="sub due-soon">Due soon</small>' : ""}</td>
      <td class="cell-number">${money(total(v))}</td>
      <td>${badge(v)}</td>
      <td class="actions"><span class="row-actions">${act("view", v, "eye", "Preview and print")}${payable(v) ? act("pay", v, "check", "Mark paid") : act("edit", v, "edit", "Edit")}${act("delete", v, "trash", "Delete")}</span></td></tr>`).join("")}
    </tbody><tfoot><tr><td></td><th scope="row" colspan="2">Page total (excl. cancelled)</th><td class="c-ref"></td><td class="c-due"></td>
    <td class="cell-number">${money(sum(rows.filter((v) => v.status !== "Cancelled")))}</td><td></td><td></td></tr></tfoot></table></div>`;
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
    : `<div class="empty"><strong>No invoices found</strong><p class="muted">Try another search or filter.</p><button type="button" class="btn btn--primary" data-act="reset" data-id="reset">Reset Filters</button></div>`;

  const page = (n, label, aria, off) => `<button type="button" data-act="page" data-id="${n}" aria-label="${aria}" ${off ? "disabled" : ""} ${label === state.page ? 'aria-current="page"' : ""}>${label}</button>`;
  $(".pager").innerHTML = `<span class="muted">Showing ${rows.length ? start + 1 : 0}–${start + rows.length} of ${list.length} invoices</span><nav aria-label="Invoice pages">
    ${page(state.page - 1, "‹", "Previous page", state.page === 1)}${Array.from({ length: pages }, (_, i) => page(i + 1, i + 1, `Page ${i + 1}`)).join("")}${page(state.page + 1, "›", "Next page", state.page === pages)}</nav>`;

  $("[data-status]").textContent = selected.size ? `${selected.size} selected` : list.length ? `${list.length} invoices` : "No invoices found";
  $(".bulk").hidden = !selected.size;
  $(".bulk strong").textContent = `${selected.size} selected`;
  if (focused.act) $(`[data-act="${focused.act}"][data-id="${focused.id}"]`)?.focus();
}

// Changing what is listed drops the selection, so a bulk action never hits hidden rows.
function refilter() { selected.clear(); state.page = 1; render(); }

function documentHtml(v) {
  const t = totals(v);
  const line = (k, val) => `<div><dt>${k}</dt><dd>${val}</dd></div>`;
  const supplier = role(v) === "Supplier";
  return `<article class="invoice-doc">
    <header><div><strong class="logo">DealDeck</strong><small>DealDeck Store · billing@dealdeck.example.com</small></div>
      <div class="doc-heading"><h2 id="preview-title">INVOICE</h2><span class="code">${v.id}</span> ${badge(v)}</div></header>
    <dl class="meta">
      ${line(supplier ? "Bill From" : "Bill To", `<b>${esc(v.party)}</b><br>${esc(v.email || "—")}`)}
      ${line("Issue Date", time(v.issued))}${line("Due Date", time(v.due))}${line("Transaction Ref", v.tx || "—")}
    </dl>
    <table><caption class="sr-only">Line items</caption><thead><tr><th scope="col">Item</th><th scope="col">Qty</th><th scope="col">Unit Price</th><th scope="col">Total</th></tr></thead>
      <tbody>${v.lines.map((l) => `<tr><td>${esc(l.item)}</td><td>${l.qty}</td><td>${money(l.price)}</td><td>${money(cents(l.qty * l.price))}</td></tr>`).join("")}</tbody></table>
    <dl class="sums">${line("Subtotal", money(t.subtotal))}${line("Discount", `-${money(v.discount)}`)}${line(`Tax (${v.taxRate}%)`, money(t.tax))}${line("<b>Grand Total</b>", `<b>${money(t.total)}</b>`)}</dl>
    <section><h3>Payment Instructions</h3><p>${supplier ? "Pay the supplier by bank transfer under the agreed terms." : "Bank transfer to DealDeck Store, account •••• 4821."} Quote ${v.id}.</p></section>
    <section><h3>Notes</h3><p>${esc(v.notes || "—")}</p></section>
  </article>`;
}

function openPreview(v) {
  preview.dataset.id = v.id;
  preview.querySelector(".doc").innerHTML = documentHtml(v);
  preview.querySelector("[data-do=pay]").hidden = !payable(v);
  preview.querySelector("[data-do=remind]").hidden = !unpaid(v);
  if (!preview.open) preview.showModal();
}

function duplicate(v) {
  const due = new Date(new Date(TODAY).getTime() + 14 * 864e5).toISOString().slice(0, 10);
  const copy = { ...v, id: nextId(), lines: v.lines.map((l) => ({ ...l })), status: "Draft", issued: TODAY, due, tx: "" };
  items = [copy, ...items];
  render();
  openPreview(copy);
  toast(`${copy.id} created as a draft`);
}

const nextId = () => `INV-${Math.max(1000, ...items.map((v) => Number(v.id.slice(4)))) + 1}`;

// Line-item builder
const lineBox = form.querySelector(".lines");
let lineId = 0;
function addLine(l = { item: "", qty: 1, price: "" }) {
  const id = `line-${++lineId}`;
  const row = document.createElement("div");
  row.className = "line-row";
  row.innerHTML = `<label class="sr-only" for="${id}-item">Item</label><input id="${id}-item" name="item" list="catalog" required maxlength="80" pattern=".*\\S.*" placeholder="Item" value="${esc(l.item)}">
    <label class="sr-only" for="${id}-qty">Quantity</label><input id="${id}-qty" name="qty" type="number" min="1" step="1" required value="${l.qty}">
    <label class="sr-only" for="${id}-price">Unit price</label><input id="${id}-price" name="price" type="number" min="0" step="0.01" required placeholder="Price" value="${l.price}">
    <button type="button" class="icon-btn" data-remove aria-label="Remove line">${icon("trash")}</button>`;
  lineBox.append(row);
}
const readLines = () => [...lineBox.children].map((row) => {
  const [item, qty, price] = row.querySelectorAll("input");
  return { item: item.value.trim(), qty: Number(qty.value), price: Number(price.value) };
});
function recalc() {
  const discount = Number(form.elements.discount.value || 0);
  const t = totals({ lines: readLines(), discount, taxRate: Number(form.elements.taxRate.value || 0) });
  form.querySelector("[name=out-subtotal]").value = money(t.subtotal);
  form.querySelector("[name=out-tax]").value = money(t.tax);
  form.querySelector("[name=out-total]").value = money(t.total);
  form.elements.discount.setCustomValidity(discount > t.subtotal ? "Discount is larger than the subtotal." : "");
  form.elements.due.setCustomValidity(form.elements.due.value && form.elements.due.value < form.elements.issued.value ? "Due date is before the issue date." : "");
}
form.addEventListener("input", (e) => {
  if (e.target.name === "item") {
    const product = products.find((p) => p.name === e.target.value);
    if (product) e.target.parentElement.querySelector("[name=price]").value = product.price;
  }
  if (e.target.name === "party" && emailOf(e.target.value)) form.elements.email.value = emailOf(e.target.value);
  recalc();
});
form.addEventListener("click", (e) => {
  if (e.target.closest("[data-add-line]")) addLine();
  const remove = e.target.closest("[data-remove]");
  if (remove && lineBox.children.length > 1) remove.parentElement.remove();
  recalc();
});

function openBuilder(v) {
  form.reset();
  builder.dataset.id = v?.id ?? "";
  form.querySelector("h2").textContent = v ? `Edit ${v.id}` : "Create Invoice";
  lineBox.innerHTML = "";
  (v?.lines ?? [undefined]).forEach(addLine);
  form.elements.issued.value = TODAY;
  form.elements.due.value = "2023-12-29";
  if (v) for (const k of ["type", "party", "email", "issued", "due", "status", "taxRate", "discount", "notes"]) form.elements[k].value = v[k];
  recalc();
  builder.showModal();
}

form.addEventListener("submit", (e) => {
  recalc();
  if (!form.reportValidity()) return e.preventDefault();
  const get = (k) => form.elements[k].value.trim();
  const old = byId(builder.dataset.id);
  const lines = readLines();
  const sameLines = old && JSON.stringify(old.lines) === JSON.stringify(lines);
  const next = {
    ...(old ?? { id: nextId(), tx: "" }),
    type: get("type"), party: get("party"), email: get("email"), issued: get("issued"), due: get("due"), status: get("status"),
    taxRate: Number(get("taxRate") || 0), discount: Number(get("discount") || 0), notes: get("notes"), lines,
    summary: sameLines ? old.summary : `${lines[0].item} ×${lines[0].qty}${lines.length > 1 ? ` +${lines.length - 1} more` : ""}`,
  };
  items = old ? items.map((v) => (v.id === next.id ? next : v)) : [next, ...items];
  render();
  toast(`${next.id} saved`);
});

function askDelete(ids) {
  confirmBox.ids = ids;
  confirmBox.querySelector("p").textContent = `Delete ${ids.length === 1 ? ids[0] : `${ids.length} invoices`}? This cannot be undone.`;
  confirmBox.showModal();
}

function pay(ids) {
  const done = items.filter((v) => ids.includes(v.id) && payable(v));
  done.forEach((v) => { v.status = "Paid"; });
  render();
  toast(`${done.length} invoice${done.length === 1 ? "" : "s"} marked as paid`);
}
function remind(ids) {
  const to = items.filter((v) => ids.includes(v.id) && unpaid(v));
  toast(to.length ? `Reminder simulated for ${to.map((v) => v.id).join(", ")}. No email is sent yet.` : "No unpaid sent invoices selected.");
}

root.addEventListener("click", (e) => {
  const tab = e.target.closest("[role=tab]");
  if (tab) { state.status = tab.dataset.status; return refilter(); }
  const b = e.target.closest("[data-act]");
  if (!b) {
    const row = e.target.closest("[data-row]");
    if (row && !e.target.closest("input, button, td:first-child")) openPreview(byId(row.dataset.row));
    return;
  }
  const { act: name, id } = b.dataset;
  if (name === "add") openBuilder();
  else if (name === "view") openPreview(byId(id));
  else if (name === "edit") openBuilder(byId(id));
  else if (name === "pay") pay([id]);
  else if (name === "delete") askDelete([id]);
  else if (name === "bulk-pay") { const ids = [...selected]; selected.clear(); pay(ids); }
  else if (name === "bulk-remind") remind([...selected]);
  else if (name === "bulk-delete") askDelete([...selected]);
  else if (name === "export") exportRows(visible());
  else if (name === "export-selected") exportRows(items.filter((v) => selected.has(v.id)));
  else if (name === "page") { state.page = Number(id); render(); }
  else if (name === "reset") {
    Object.assign(state, { q: "", status: "All", type: "All" });
    $("[name=q]").value = ""; $("[name=type]").value = "All";
    refilter();
  }
});

tabKeys($("[role=tablist]"));

root.addEventListener("input", (e) => {
  const { name, value } = e.target;
  if (["q", "type", "sort"].includes(name)) { state[name] = value; refilter(); }
});

root.addEventListener("change", (e) => {
  const { act: name, id } = e.target.dataset;
  if (name === "pick") e.target.checked ? selected.add(id) : selected.delete(id);
  else if (name === "all") root.querySelectorAll('[data-act="pick"]').forEach((box) => e.target.checked ? selected.add(box.dataset.id) : selected.delete(box.dataset.id));
  else if (e.target.name === "period") return chart();
  else return;
  render();
});

preview.addEventListener("click", (e) => {
  const what = e.target.closest("[data-do]")?.dataset.do;
  if (!what) return;
  const v = byId(preview.dataset.id);
  if (what === "close") preview.close();
  else if (what === "print") window.print();
  else if (what === "pay") { pay([v.id]); openPreview(v); toast(`${v.id} marked as paid`); }
  else if (what === "remind") remind([v.id]);
  else if (what === "duplicate") duplicate(v);
  else {
    preview.close();
    what === "edit" ? openBuilder(v) : askDelete([v.id]);
  }
});

// Print only the invoice: copy it out of the modal, and hide everything else while printing.
addEventListener("beforeprint", () => {
  if (!preview.open) return;
  printArea.innerHTML = preview.querySelector(".doc").innerHTML;
  document.body.classList.add("printing");
});
addEventListener("afterprint", () => { document.body.classList.remove("printing"); printArea.innerHTML = ""; });

confirmBox.querySelector("form").addEventListener("submit", (e) => {
  if (e.submitter.value !== "delete") return;
  items = items.filter((v) => !confirmBox.ids.includes(v.id));
  confirmBox.ids.forEach((id) => selected.delete(id));
  render();
});

document.querySelector("#invoice-parties").innerHTML = [...consumers.map((c) => c.name), ...Object.keys(suppliers)].map((n) => `<option value="${esc(n)}">`).join("");
document.querySelector("#catalog").innerHTML = products.map((p) => `<option value="${esc(p.name)}">`).join("");

// Collection chart: history plus this month's invoices.
const plot = $(".bar-plot");
const tip = plot.querySelector(".tip");
let months = [];
let max = 1;
let active = 10;
function show(i) {
  active = i;
  const [month, billed, got] = months[i];
  tip.innerHTML = `<span class="tip-muted">${money(billed)}<small>Invoiced · ${month}</small></span><span class="tip-accent">${money(got)}<small>Collected</small></span>`;
  placeTip(tip, (i + 0.5) / months.length, 1 - Math.max(billed, got) / max,
    (w, h) => [i >= months.length / 2 ? -w - 10 : 10, -h / 2]);
}
function chart() {
  const all = history.map(([month, billed, got], m) => {
    const live = items.filter((v) => v.status !== "Cancelled" && v.issued.startsWith(`2023-${String(m + 1).padStart(2, "0")}`));
    return [month, cents(billed + sum(live)), cents(got + sum(live.filter((v) => v.status === "Paid")))];
  });
  months = $("[name=period]").value === "6" ? all.slice(-6) : all;
  max = Math.max(4000, Math.ceil(Math.max(...months.map(([, a, b]) => Math.max(a, b))) / 4000) * 4000);
  $(".y").innerHTML = [4, 3, 2, 1, 0].map((n) => `<span>${(max * n) / 4000}K</span>`).join("");
  plot.querySelectorAll(".month").forEach((b) => b.remove());
  plot.closest("figure").querySelector("figcaption").textContent =
    `Invoiced and collected per month. ${months.map(([m, a, b]) => `${m}: invoiced ${money(a)}, collected ${money(b)}`).join("; ")}.`;
  months.forEach(([month, billed, got], i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "month";
    b.setAttribute("aria-label", `${month}: invoiced ${money(billed)}, collected ${money(got)}`);
    b.innerHTML = `<i style="--h:${(billed / max) * 100}%"></i><i style="--h:${(got / max) * 100}%"></i><span>${month}</span>`;
    b.addEventListener("pointerenter", () => show(i));
    b.addEventListener("focus", () => show(i));
    plot.append(b);
  });
  show(Math.min(active, months.length - 1));
}
render();
new ResizeObserver(() => show(active)).observe(plot);
