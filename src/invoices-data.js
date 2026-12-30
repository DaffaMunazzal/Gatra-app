// Mock invoices. Replace with Tauri commands (invoke) when the Rust backend exists.
// Status "Overdue" is not stored: it is a Sent invoice whose due date has passed.
const row = (n, type, party, issued, due, status, tx, summary, lines, notes = "Payment due by the date above.") => ({
  id: `INV-${n}`, type, party, email: "", issued: `2023-12-${issued}`, due: `2023-12-${due}`, status, tx: tx ? `TX-2023-0${tx}` : "",
  summary, lines: lines.map(([item, qty, price]) => ({ item, qty, price })), taxRate: 0, discount: 0, notes,
});

export const invoices = [
  row(1054, "Customer Sale", "Mia Schneider", "15", "29", "Draft", 0, "Desk Lamp ×2", [["Desk Lamp", 2, 27.5]]),
  row(1053, "Supplier Purchase", "Meja Main Studio", "14", "28", "Draft", 0, "Strategy Board Game restock", [["Strategy Board Game", 20, 22]]),
  row(1052, "Customer Sale", "Lukas Weber", "15", "15", "Paid", 148, "Standing Desk ×1", [["Standing Desk", 1, 319]]),
  row(1051, "Customer Sale", "Olivia Bennett", "15", "22", "Sent", 147, "VR Headset ×1", [["VR Headset", 1, 349]]),
  row(1050, "Supplier Purchase", "Nusa Tech Supply", "14", "21", "Paid", 146, "Wireless Earbuds restock", [["Wireless Earbuds", 20, 41]]),
  row(1049, "Customer Sale", "Ava Thompson", "13", "20", "Paid", 145, "VR Headset ×4", [["VR Headset", 4, 349]]),
  row(1048, "Supplier Purchase", "Kayu Living Co.", "12", "13", "Sent", 144, "Standing Desk restock", [["Standing Desk", 5, 248]]),
  row(1047, "Customer Sale", "Emma Fischer", "11", "18", "Paid", 143, "Wireless Earbuds ×6", [["Wireless Earbuds", 6, 49.9]]),
  row(1046, "Customer Sale", "Isla Nguyen", "10", "17", "Paid", 142, "Standing Desk ×3", [["Standing Desk", 3, 319]]),
  row(1045, "Supplier Purchase", "Arcadia Distribution", "08", "15", "Paid", 140, "Game Controller restock", [["Game Controller", 16, 40]]),
  row(1044, "Customer Sale", "Lukas Weber", "07", "14", "Paid", 139, "Desk Lamp ×5", [["Desk Lamp", 5, 27.5]]),
  row(1043, "Customer Sale", "Chloe Martin", "09", "16", "Cancelled", 141, "Game Controller ×2 (Refunded)", [["Game Controller", 2, 59]], "Cancelled after refund."),
  row(1040, "Customer Sale", "Ava Thompson", "02", "09", "Sent", 134, "Strategy Board Game ×3", [["Strategy Board Game", 3, 34]], "Card payment failed. Please retry."),
  row(1039, "Customer Sale", "Emma Fischer", "01", "17", "Sent", 133, "VR Headset ×2", [["VR Headset", 2, 349]]),
];

// [month, invoiced, collected] before December; December comes from the invoices above.
export const history = [
  ["Jan", 5600, 5100], ["Feb", 4900, 4600], ["Mar", 6500, 5900], ["Apr", 6700, 6200], ["May", 6300, 5700], ["Jun", 7400, 6900],
  ["Jul", 8300, 7500], ["Aug", 7600, 7100], ["Sep", 8500, 7900], ["Oct", 9400, 8600], ["Nov", 11200, 10300], ["Dec", 0, 0],
];
