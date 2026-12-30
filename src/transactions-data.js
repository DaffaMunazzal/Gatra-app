// Mock ledger. Replace with Tauri commands (invoke) when the Rust backend exists.
export const suppliers = {
  "Nusa Tech Supply": "orders@nusatech.example.com",
  "Kayu Living Co.": "billing@kayuliving.example.com",
  "Meja Main Studio": "hello@mejamain.example.com",
  "Arcadia Distribution": "accounts@arcadia.example.com",
};

// taxRate: sales tax already included in the amount.
const row = (n, date, time, type, party, ref, item, category, method, amount, fee, status, extra = {}) =>
  ({ id: `TX-2023-0${n}`, date: `2023-12-${date}`, time, type, party, ref, item, category, method, amount, fee, status,
     taxRate: type === "Expense" ? 0 : 0.11, card: String(4000 + n * 7).slice(-4), notes: "", refundOf: "", ...extra });

export const transactions = [
  row(148, "15", "14:20", "Income", "Lukas Weber", "INV-1052", "Standing Desk", "Furniture", "Credit Card", 319, 9.25, "Completed"),
  row(147, "15", "11:05", "Income", "Olivia Bennett", "INV-1051", "VR Headset", "Games", "E-Wallet", 349, 7.0, "Pending"),
  row(146, "14", "16:42", "Expense", "Nusa Tech Supply", "INV-1050", "Wireless Earbuds restock", "Electronic", "Bank Transfer", 820, 2.5, "Completed"),
  row(145, "13", "09:18", "Income", "Ava Thompson", "INV-1049", "VR Headset ×4", "Games", "Credit Card", 1396, 40.5, "Completed"),
  row(144, "12", "15:30", "Expense", "Kayu Living Co.", "INV-1048", "Standing Desk restock", "Furniture", "Bank Transfer", 1240, 2.5, "Pending"),
  row(143, "11", "10:02", "Income", "Emma Fischer", "INV-1047", "Wireless Earbuds ×6", "Electronic", "Credit Card", 299.4, 8.7, "Completed"),
  row(142, "10", "13:47", "Income", "Isla Nguyen", "INV-1046", "Standing Desk ×3", "Furniture", "Bank Transfer", 957, 2.5, "Completed"),
  row(141, "09", "17:25", "Refund", "Chloe Martin", "INV-1043", "Refund · Game Controller ×2", "Games", "E-Wallet", 118, 0, "Completed", { refundOf: "TX-2023-0137" }),
  row(140, "08", "08:55", "Expense", "Arcadia Distribution", "INV-1045", "Game Controller restock", "Games", "Bank Transfer", 640, 2.5, "Completed"),
  row(139, "07", "12:11", "Income", "Lukas Weber", "INV-1044", "Desk Lamp ×5", "Furniture", "Store Credit", 137.5, 0, "Completed"),
  row(137, "05", "19:03", "Income", "Chloe Martin", "INV-1043", "Game Controller ×2", "Games", "E-Wallet", 118, 2.4, "Refunded"),
  row(136, "04", "10:36", "Expense", "Meja Main Studio", "INV-1042", "Strategy Board Game restock", "Games", "Credit Card", 408, 11.8, "Completed"),
  row(135, "03", "14:58", "Income", "Olivia Bennett", "INV-1041", "Standing Desk ×4", "Furniture", "Credit Card", 1276, 37, "Completed"),
  row(134, "02", "09:40", "Income", "Ava Thompson", "INV-1040", "Strategy Board Game ×3", "Games", "Store Credit", 102, 0, "Failed"),
  row(133, "01", "11:22", "Income", "Emma Fischer", "INV-1039", "VR Headset ×2", "Games", "Bank Transfer", 698, 2.5, "Pending"),
];

// [month, income, expenses] before December; December comes from the ledger above.
export const history = [
  ["Jan", 3200, 2100], ["Feb", 2900, 1800], ["Mar", 3800, 2400], ["Apr", 4100, 2300], ["May", 3600, 2500], ["Jun", 4400, 2700],
  ["Jul", 4900, 3100], ["Aug", 4600, 2600], ["Sep", 5200, 3000], ["Oct", 5600, 3400], ["Nov", 6800, 3900], ["Dec", 0, 0],
];
