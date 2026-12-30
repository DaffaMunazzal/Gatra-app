// Rupiah and date helpers. Dates are local-time "YYYY-MM-DD" keys.
export const CURRENCY_PREFIX = "Rp.";
const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
const short = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });
export const formatRupiah = (v) => `${CURRENCY_PREFIX} ${number.format(v)}`;
export function formatCompactRupiah(v) {
  const [size, unit] = [[1e9, " M"], [1e6, " jt"], [1e3, " rb"]].find(([n]) => Math.abs(v) >= n) ?? [1, ""];
  return `${CURRENCY_PREFIX} ${short.format(v / size)}${unit}`;
}

const pad = (n) => String(n).padStart(2, "0");
export const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = (key) => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const todayKey = () => toKey(new Date());
export const addDays = (key, n) => {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
};
export const getMonthKey = (key) => key.slice(0, 7);
export const weekday = (key) => (fromKey(key).getDay() + 6) % 7; // Monday = 0
export const weekStart = (key) => addDays(key, -weekday(key));
export const formatDate = (key, options = { day: "numeric", month: "long", year: "numeric" }) =>
  fromKey(key).toLocaleDateString("id-ID", options);
export const longDate = (key) => formatDate(key, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

console.assert(formatRupiah(1250000) === "Rp. 1.250.000", "formatRupiah");
console.assert(formatCompactRupiah(2500000) === "Rp. 2,5 jt" && formatCompactRupiah(450000) === "Rp. 450 rb", "formatCompactRupiah");
console.assert(addDays("2026-12-31", 1) === "2027-01-01" && weekStart("2026-12-31") === "2026-12-28", "dates");
