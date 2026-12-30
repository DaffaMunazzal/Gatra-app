// Helpers used by more than one page.
export const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const money = (v) => v.toLocaleString("en-US", { style: "currency", currency: "USD" });
export const icon = (id) => `<svg aria-hidden="true"><use href="#i-${id}"/></svg>`;
// Quote every cell; a leading =+-@ would run as a formula in a spreadsheet.
export const csvCell = (v) => `"${String(v).replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
console.assert(csvCell('=a"b') === `"'=a""b"`, "csvCell");

export function downloadFile(filename, text, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export const downloadCsv = (filename, rows) =>
  downloadFile(filename, rows.map((r) => r.map(csvCell).join(",")).join("\r\n"), "text/csv");

export const when = (iso, text) => `<time datetime="${iso}">${text}</time>`;

// A table checkbox with its (visually hidden) label.
export const check = (id, attrs, label, on) =>
  `<input type="checkbox" id="${id}" ${attrs} ${on ? "checked" : ""}><label class="sr-only" for="${id}">${label}</label>`;

// Ratings are read-only: they come from customer reviews.
export function rating({ rating: score, reviewCount }) {
  if (!reviewCount) return '<span class="muted">No ratings yet</span>';
  const s = score.toFixed(1);
  return `<span role="img" aria-label="Rated ${s} out of 5 from ${reviewCount} customer reviews"><span class="star">★</span> ${s} (${reviewCount})</span>`;
}
console.assert(rating({ rating: null, reviewCount: 0 }).includes("No ratings yet") && rating({ rating: 5, reviewCount: 2 }).includes("5.0 (2)"), "rating");

// Left and right arrows move between tabs.
export function tabKeys(list) {
  list.addEventListener("keydown", (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const tabs = [...list.querySelectorAll("[role=tab]")];
    const next = tabs[(tabs.indexOf(e.target) + step + tabs.length) % tabs.length];
    next.focus();
    next.click();
  });
}
