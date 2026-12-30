// Mock Dashboard data, all relative to the system clock. Replace with Tauri commands (invoke) when SQLite exists.
import { todayKey, addDays, getMonthKey, weekday, fromKey, toKey } from "./format.js";

const today = todayKey();

// Unit prices in Rupiah; names, ratings and review counts come from the catalog.
export const productInfo = {
  "Wireless Earbuds": { price: 350000, icon: "headphones", tint: "blue", category: "Elektronik" },
  "Game Controller": { price: 425000, icon: "gamepad", tint: "green", category: "Game" },
  "Desk Lamp": { price: 185000, icon: "lamp", tint: "amber", category: "Furnitur" },
  "Mechanical Keyboard": { price: 650000, icon: "package", tint: "blue", category: "Elektronik" },
  "Standing Desk": { price: 2450000, icon: "lamp", tint: "amber", category: "Furnitur" },
};

// One sale record per product and moment: minutes before now, quantity.
export const sales = [
  ["Wireless Earbuds", 12, 2], ["Game Controller", 125, 1], ["Desk Lamp", 300, 3],
  ["Mechanical Keyboard", 1500, 1], ["Standing Desk", 2900, 1],
].flatMap(([product, ago, qty]) => Array.from({ length: 12 }, (_, i) =>
  ({ product, at: Date.now() - (ago + i * 3 * 1440) * 60000, qty: 1 + ((qty + i) % 3) })));

// Same date, same figures. Nothing in the future or more than two years back.
export function dayStats(key) {
  if (key > today || key < addDays(today, -730)) return { orders: 0, revenue: 0, expense: 0 };
  let seed = 0;
  for (const c of key) seed = (seed * 31 + c.charCodeAt(0)) % 100003;
  const orders = 14 + (seed % 27) - (weekday(key) === 6 ? 6 : 0);
  return { orders, revenue: orders * (115000 + (seed % 9) * 12000), expense: seed % 4 === 0 ? 750000 + (seed % 11) * 125000 : 0 };
}

export const calendarColors = {}; // "YYYY-MM-DD" -> one hex colour
export const calendarNotes = [];
calendarColors[addDays(today, -2)] = "#16A34A";
calendarColors[today] = "#D97706";
[[0, "Setor kas ke bank", "Setor hasil penjualan sebelum jam 15.00."],
 [0, "Promo akhir pekan", "Pasang harga promo untuk aksesoris."],
 [-9, "Pemasok libur", "Kayu Living libur, pesan lebih awal."]].forEach(([offset, title, content], i) =>
  calendarNotes.push({ id: i + 1, date: addDays(today, offset), title, content, createdAt: new Date().toISOString() }));

const lastSunday = addDays(today, -((weekday(today) + 1) % 7));
export const schedules = [
  [today, "09:00", "restock", "Restock dari pemasok", "Gudang", "Terima earbuds dan controller, cocokkan dengan nota.", false],
  [today, "11:30", "delivery", "Pengiriman kurir", "Meja depan", "3 paket: Bandung, Bekasi, Depok.", false],
  [today, "14:00", "stock", "Cek stok rak", "Toko", "Hitung lampu meja dan kursi.", false],
  [lastSunday, "17:00", "sales", "Cek sales mingguan", "Kasir", "Bandingkan omzet dengan minggu lalu.", true],
].map(([date, time, kind, title, place, note, weekly], i) => ({ id: i + 1, date, time, kind, title, place, note, weekly }));

export const restocks = [
  { id: 1, title: "Restock Elektronik", supplier: "Nusa Tech Supply", icon: "headphones", tint: "blue", progress: 45, etaDays: 2, status: "Aktif" },
  { id: 2, title: "Restock Furnitur", supplier: "Kayu Living Co.", icon: "lamp", tint: "amber", progress: 75, etaDays: 5, status: "Aktif" },
  { id: 3, title: "Restock Game", supplier: "Arcadia Distribution", icon: "gamepad", tint: "green", progress: 100, etaDays: 0, status: "Selesai" },
];

// A day of this month near today, kept inside the month.
function thisMonth(offset) {
  const now = fromKey(today);
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return toKey(new Date(now.getFullYear(), now.getMonth(), Math.min(last, Math.max(1, now.getDate() + offset))));
}
const lastMonth = (day) => {
  const now = fromKey(today);
  return toKey(new Date(now.getFullYear(), now.getMonth() - 1, day));
};
export const tasks = [
  [thisMonth(0), "10:00", "Perbarui harga aksesoris", "tag", "urgent", true],
  [thisMonth(1), "09:00", "Bayar faktur pemasok", "receipt", "running", false],
  [thisMonth(3), "13:00", "Kirim pesanan grosir", "package", "upcoming", false],
  [thisMonth(5), "16:00", "Siapkan promo bulanan", "tag", "upcoming", true],
  [thisMonth(-1), "11:00", "Rekap nota pengeluaran", "receipt", "done", false],
  [thisMonth(-4), "15:00", "Cek garansi headset", "package", "running", false],
  [thisMonth(6), "08:00", "Bayar listrik toko", "receipt", "upcoming", false],
  [lastMonth(12), "09:00", "Stok opname bulan lalu", "package", "done", false],
  [lastMonth(20), "14:00", "Lapor pajak bulanan", "receipt", "done", false],
  [lastMonth(27), "10:00", "Perpanjang sewa gudang", "tag", "upcoming", false],
].map(([date, time, title, icon, status, pinned], i) => ({ id: i + 1, title, at: `${date}T${time}`, icon, status, pinned }));

console.assert(tasks.filter((t) => getMonthKey(t.at) === getMonthKey(today)).length === 7, "seven tasks this month");
