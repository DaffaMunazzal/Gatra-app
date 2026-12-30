// Puts a tooltip at fraction (fx, fy) of its chart, shifted by offset(w, h), and keeps it inside.
export function placeTip(tip, fx, fy, offset, minY = 0) {
  const { clientWidth: W, clientHeight: H } = tip.parentElement;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  const [dx, dy] = offset(w, h);
  tip.style.left = `${Math.max(0, Math.min(fx * W + dx, W - w))}px`;
  tip.style.top = `${Math.max(minY, Math.min(fy * H + dy, H - h))}px`;
}

// [month, seen, sales] in thousands
const data = [
  ["Jan", 22.5, 42.1], ["Feb", 56.4, 30.2], ["Mar", 15.6, 12.4], ["Apr", 43.787, 39.784],
  ["May", 22.8, 11.3], ["Jun", 34.1, 21.5], ["Jul", 30.4, 12.4],
];

// The axis in the design is uneven (0, 10, 20, 40, 60K), each step a quarter of the height.
const ticks = [0, 10, 20, 40, 60];
function height(v) {
  const i = Math.max(1, ticks.findIndex((t) => t >= v));
  return 25 * (i - 1 + (v - ticks[i - 1]) / (ticks[i] - ticks[i - 1]));
}
console.assert(height(0) === 0 && height(10) === 25 && height(30) === 62.5 && height(60) === 100, "height()");

const plot = document.querySelector(".plot");
const tip = plot.querySelector(".tip");
const fmt = (v) => Math.round(v * 1000).toLocaleString("de-DE");

let active = 3;
function show(i) {
  active = i;
  const [, seen, sales] = data[i];
  tip.innerHTML = `<span class="tip-muted">${fmt(seen)}<small>Products</small></span><span class="tip-accent">${fmt(sales)}<small>Products</small></span>`;
  placeTip(tip, (i + 0.5) / data.length, 1 - height(Math.max(seen, sales)) / 100,
    (w, h) => [i > data.length / 2 ? -w - 14 : 14, -h / 2]);
}

data.forEach(([month, seen, sales], i) => {
  const bar = document.createElement("button");
  bar.type = "button";
  bar.className = "month";
  bar.setAttribute("aria-label", `${month}: seen ${fmt(seen)}, sales ${fmt(sales)}`);
  bar.innerHTML = `<i style="--h:${height(seen)}%"></i><i style="--h:${height(sales)}%"></i><span>${month}</span>`;
  bar.addEventListener("pointerenter", () => show(i));
  bar.addEventListener("focus", () => show(i));
  plot.append(bar);
});
plot.closest("figure").querySelector("figcaption").textContent =
  `Seen products and sales per month. ${data.map(([m, seen, sales]) => `${m}: seen ${fmt(seen)}, sales ${fmt(sales)}`).join("; ")}.`;
// Fires on first layout, on resize, and when the hidden page is shown.
new ResizeObserver(() => show(active)).observe(plot);
