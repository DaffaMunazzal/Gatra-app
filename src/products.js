import { products as seed, categories } from "./products-data.js";
import { esc, money, icon, downloadCsv, check, rating } from "./shared.js";

const PAGE_SIZE = 8;
const root = document.querySelector(".catalog-page");
const $ = (s) => root.querySelector(s);
const editor = document.querySelector("#editor");
const restock = document.querySelector("#restock");
const confirmBox = document.querySelector("#confirm");

let items = seed.map((p) => ({ ...p }));
const state = { q: "", category: "All", status: "All", sort: "name-asc", view: "table", page: 1 };
const selected = new Set();

// A bulk "Set Status" overrides the computed status until the stock is next changed.
const statusOf = (p) => p.override ?? (p.stock <= 0 ? "Out of Stock" : p.stock <= p.threshold ? "Low Stock" : "In Stock");
const badgeClass = { "In Stock": "success", "Low Stock": "warning", "Out of Stock": "danger" };
console.assert(statusOf({ stock: 0, threshold: 5 }) === "Out of Stock" && statusOf({ stock: 5, threshold: 5 }) === "Low Stock" && statusOf({ stock: 6, threshold: 5 }) === "In Stock", "statusOf");

function visible() {
  const q = state.q.trim().toLowerCase();
  const [key, dir] = state.sort.split("-");
  return items
    .filter((p) => (!q || `${p.name} ${p.sku}`.toLowerCase().includes(q))
      && (state.category === "All" || p.category === state.category)
      && (state.status === "All" || statusOf(p) === state.status))
    .sort((a, b) => (key === "name" ? a.name.localeCompare(b.name) : a[key] - b[key]) * (dir === "asc" ? 1 : -1));
}

const thumb = (p) => `<span class="ico tint-${categories[p.category].tint}">${icon(categories[p.category].icon)}</span>`;
const badge = (p) => `<span class="badge badge--${badgeClass[statusOf(p)]}">${statusOf(p)}</span>`;
const bar = (p, max) => `<span class="meter meter--${badgeClass[statusOf(p)]}" role="progressbar" aria-label="Stock of ${esc(p.name)}" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${p.stock}"><i style="width:${max ? (p.stock / max) * 100 : 0}%"></i></span>`;
const act = (name, p, iconId, label) => `<button type="button" class="icon-btn" data-act="${name}" data-id="${p.id}" aria-label="${label} ${esc(p.name)}" title="${label}">${icon(iconId)}</button>`;

function table(rows, max) {
  const th = (key, label, cls = "") => {
    const on = state.sort.startsWith(`${key}-`);
    const asc = state.sort.endsWith("asc");
    return `<th scope="col" class="${cls}" aria-sort="${on ? (asc ? "ascending" : "descending") : "none"}"><button type="button" data-act="sort" data-id="${key}">${label} <span aria-hidden="true">${on ? (asc ? "↑" : "↓") : "↕"}</span></button></th>`;
  };
  const all = rows.every((p) => selected.has(p.id));
  return `<div class="table-wrap"><table class="catalog-table"><caption class="sr-only">Products</caption><thead><tr>
    <th scope="col">${check("products-all", 'data-act="all" data-id="all"', "Select all on this page", all)}</th>
    ${th("name", "Product")}<th scope="col">Category</th><th scope="col" class="c-supplier">Supplier</th>${th("price", "Price", "cell-number")}${th("stock", "Stock")}
    <th scope="col" class="c-rating" title="From verified customer reviews">Rating</th><th scope="col">Status</th><th scope="col" class="cell-number">Actions</th></tr></thead><tbody>
    ${rows.map((p) => `<tr class="${selected.has(p.id) ? "picked" : ""}">
      <td>${check(`products-pick-${p.id}`, `data-act="pick" data-id="${p.id}"`, `Select ${esc(p.name)}`, selected.has(p.id))}</td>
      <th scope="row"><div class="item">${thumb(p)}<div><strong>${esc(p.name)}</strong><small>${esc(p.sku)}<span class="alt-supplier"> · ${esc(p.supplier)}</span><span class="alt-rating"> · ${rating(p)}</span></small></div></div></th>
      <td><span class="chip">${p.category}</span></td>
      <td class="c-supplier">${esc(p.supplier)}</td>
      <td class="cell-number">${money(p.price)}</td>
      <td class="stock">${p.stock} units${bar(p, max)}</td>
      <td class="c-rating">${rating(p)}</td>
      <td>${badge(p)}</td>
      <td class="cell-number"><span class="row-actions">${act("edit", p, "edit", "Edit")}${act("restock", p, "plus", "Restock")}${act("delete", p, "trash", "Delete")}</span></td></tr>`).join("")}
    </tbody></table></div>`;
}

function grid(rows, max) {
  return `<div class="product-grid">${rows.map((p) => `<article class="card">
    <div class="item">${thumb(p)}<div><h3>${esc(p.name)}</h3><small>${esc(p.sku)}</small></div></div>
    <div class="spread-row"><strong>${money(p.price)}</strong>${badge(p)}</div>
    <div class="stock"><small>${p.stock} units in stock</small>${bar(p, max)}</div>
    <dl class="facts"><div><dt>Rating</dt><dd>${rating(p)}</dd></div><div><dt>Category</dt><dd>${p.category}</dd></div></dl>
    <div class="spread-row"><button type="button" class="btn" data-act="edit" data-id="${p.id}" aria-label="Edit ${esc(p.name)}">Edit</button><button type="button" class="btn" data-act="restock" data-id="${p.id}" aria-label="Restock ${esc(p.name)}">Restock</button></div>
  </article>`).join("")}</div>`;
}

function render() {
  const focused = root.contains(document.activeElement) ? document.activeElement.dataset : {};
  const count = (s) => items.filter((p) => statusOf(p) === s).length;
  $("[data-kpi=total]").textContent = items.length;
  $("[data-kpi=in]").textContent = count("In Stock");
  $("[data-kpi=low]").textContent = count("Low Stock");
  $("[data-kpi=out]").textContent = count("Out of Stock");

  const list = visible();
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  state.page = Math.min(state.page, pages);
  const start = (state.page - 1) * PAGE_SIZE;
  const rows = list.slice(start, start + PAGE_SIZE);
  const max = Math.max(0, ...items.map((p) => p.stock));

  $(".results").innerHTML = rows.length ? (state.view === "table" ? table : grid)(rows, max)
    : `<div class="empty"><strong>No products found</strong><p class="muted">Try another search or filter.</p><button type="button" class="btn btn--primary" data-act="reset" data-id="reset">Reset Filters</button></div>`;

  const page = (n, label, aria, off) => `<button type="button" data-act="page" data-id="${n}" aria-label="${aria}" ${off ? "disabled" : ""} ${n === state.page && label === n ? 'aria-current="page"' : ""}>${label}</button>`;
  $(".pager").innerHTML = `<span class="muted">Showing ${rows.length ? start + 1 : 0}–${start + rows.length} of ${list.length} products</span><nav aria-label="Product pages">
    ${page(state.page - 1, "‹", "Previous page", state.page === 1)}${Array.from({ length: pages }, (_, i) => page(i + 1, i + 1, `Page ${i + 1}`)).join("")}${page(state.page + 1, "›", "Next page", state.page === pages)}</nav>`;

  $("[data-status]").textContent = selected.size ? `${selected.size} selected` : list.length ? `${list.length} products` : "No products found";
  $(".bulk").hidden = !selected.size;
  $(".bulk strong").textContent = `${selected.size} selected`;
  root.querySelectorAll("[data-view]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.view === state.view));
  $("[name=sort]").value = state.sort;
  if (focused.act) $(`[data-act="${focused.act}"][data-id="${focused.id}"]`)?.focus();
}

// Changing what is listed drops the selection, so a bulk action never hits hidden rows.
function refilter() { selected.clear(); state.page = 1; render(); }

function openEditor(p) {
  const f = editor.querySelector("form");
  f.reset();
  f.sku.setCustomValidity("");
  editor.dataset.id = p?.id ?? "";
  editor.querySelector("h2").textContent = p ? "Edit Product" : "Add Product";
  if (p) for (const k of ["name", "sku", "category", "supplier", "price", "stock", "threshold", "description"]) f[k].value = p[k] ?? "";
  editor.showModal();
}

function openRestock(p) {
  restock.dataset.id = p.id;
  restock.querySelector("p").textContent = `${p.name} · ${p.stock} units now`;
  restock.querySelector("input").value = p.stock;
  restock.showModal();
}

function askDelete(ids) {
  confirmBox.ids = ids;
  confirmBox.querySelector("p").textContent = ids.length === 1
    ? `Delete ${items.find((p) => p.id === ids[0]).name}? This cannot be undone.`
    : `Delete ${ids.length} products? This cannot be undone.`;
  confirmBox.showModal();
}

root.addEventListener("click", (e) => {
  const view = e.target.closest("[data-view]");
  if (view) { state.view = view.dataset.view; selected.clear(); return render(); }
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const { act: name, id } = b.dataset;
  const p = items.find((x) => x.id === Number(id));
  if (name === "add") openEditor();
  else if (name === "edit") openEditor(p);
  else if (name === "restock") openRestock(p);
  else if (name === "delete") askDelete([p.id]);
  else if (name === "bulk-delete") askDelete([...selected]);
  else if (name === "page") { state.page = Number(id); render(); }
  else if (name === "sort") { state.sort = `${id}-${state.sort === `${id}-asc` ? "desc" : "asc"}`; refilter(); }
  else if (name === "reset") {
    Object.assign(state, { q: "", category: "All", status: "All" });
    $("[name=q]").value = ""; $("[name=category]").value = "All"; $("[name=status]").value = "All";
    refilter();
  } else if (name === "export") {
    const head = ["Name", "SKU", "Category", "Supplier", "Price", "Stock", "Threshold", "Rating", "Status"];
    const lines = [head, ...visible().map((x) => [x.name, x.sku, x.category, x.supplier, x.price, x.stock, x.threshold, x.rating ?? "", statusOf(x)])];
    downloadCsv("dealdeck-products.csv", lines);
  }
});

root.addEventListener("input", (e) => {
  const { name, value } = e.target;
  if (["q", "category", "status", "sort"].includes(name)) { state[name] = value; refilter(); }
});

root.addEventListener("change", (e) => {
  const { act: name, id } = e.target.dataset;
  if (name === "pick") e.target.checked ? selected.add(Number(id)) : selected.delete(Number(id));
  else if (name === "all") root.querySelectorAll('[data-act="pick"]').forEach((c) => e.target.checked ? selected.add(Number(c.dataset.id)) : selected.delete(Number(c.dataset.id)));
  else if (e.target.name === "bulk-status" && e.target.value) {
    items.forEach((p) => { if (selected.has(p.id)) p.override = e.target.value; });
    e.target.value = "";
    selected.clear();
  } else return;
  render();
});

editor.querySelector("form").addEventListener("submit", (e) => {
  const f = e.target;
  if (e.submitter.value !== "save") return;
  const id = Number(editor.dataset.id) || Math.max(0, ...items.map((p) => p.id)) + 1;
  const sku = f.sku.value.trim();
  const taken = items.some((p) => p.id !== id && p.sku.toLowerCase() === sku.toLowerCase());
  f.sku.setCustomValidity(taken ? "This SKU is already used." : "");
  if (!f.name.value.trim()) f.name.value = "";
  if (!f.reportValidity()) return e.preventDefault();
  const old = items.find((p) => p.id === id);
  const next = {
    id, sku, name: f.name.value.trim(), category: f.category.value, supplier: f.supplier.value.trim(),
    price: Number(f.price.value), stock: Number(f.stock.value), threshold: Number(f.threshold.value),
    rating: old?.rating ?? null, reviewCount: old?.reviewCount ?? 0, description: f.description.value.trim(),
  };
  // Keep a bulk-set status only if stock and threshold were left alone.
  if (old && old.stock === next.stock && old.threshold === next.threshold) next.override = old.override;
  items = old ? items.map((p) => (p.id === id ? next : p)) : [next, ...items];
  render();
});
editor.querySelector("[name=sku]").addEventListener("input", (e) => e.target.setCustomValidity(""));

restock.addEventListener("click", (e) => {
  const step = Number(e.target.dataset.step);
  const input = restock.querySelector("input");
  if (step) input.value = Math.max(0, Math.trunc(Number(input.value)) + step);
});
restock.querySelector("form").addEventListener("submit", (e) => {
  if (e.submitter.value !== "save") return;
  const p = items.find((x) => x.id === Number(restock.dataset.id));
  p.stock = Number(restock.querySelector("input").value);
  delete p.override;
  render();
});

confirmBox.querySelector("form").addEventListener("submit", (e) => {
  if (e.submitter.value !== "delete") return;
  items = items.filter((p) => !confirmBox.ids.includes(p.id));
  confirmBox.ids.forEach((id) => selected.delete(id));
  render();
});

// Cancel is not a submit button, so Enter in a field saves instead of discarding.
document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => b.closest("dialog").close()));

render();
