// Mock CRM data. Replace with Tauri commands (invoke) when the Rust backend exists.
export const TODAY = "2023-12-15";
export const countries = { "United States": "US", Germany: "DE", Australia: "AU", France: "FR" };

const price = { "Wireless Earbuds": 49.9, "Game Controller": 59, "Desk Lamp": 27.5, "Standing Desk": 319, "Strategy Board Game": 34, "VR Headset": 349 };
const row = (id, name, email, phone, country, city, segment, category, orders, spent, since, recent) => ({
  id, name, email, phone, country, city, segment, category, orders, spent, since,
  lastOrder: recent[0][1], notes: "", notedAt: "",
  recent: recent.map(([product, date, status], i) => ({ id: `DD-${id}${String(90 - i).padStart(3, "0")}`, product, date, amount: price[product], status })),
});

export const consumers = [
  row(1, "Olivia Bennett", "olivia.bennett@example.com", "+1 555 0101", "United States", "Austin", "VIP", "Electronic", 14, 2486.5, "2021-03-08", [["VR Headset", "2023-12-14", "Shipping"], ["Wireless Earbuds", "2023-11-02", "Completed"]]),
  row(2, "Lukas Weber", "lukas.weber@example.com", "+49 30 5550102", "Germany", "Berlin", "VIP", "Furniture", 11, 3120, "2021-07-19", [["Standing Desk", "2023-12-09", "Completed"], ["Desk Lamp", "2023-10-21", "Completed"]]),
  row(3, "Chloe Martin", "chloe.martin@example.com", "+33 1 55 50 01 03", "France", "Lyon", "Regular", "Games", 6, 612.4, "2022-02-11", [["Strategy Board Game", "2023-12-03", "Completed"], ["Game Controller", "2023-09-15", "Completed"]]),
  row(4, "Noah Wilson", "noah.wilson@example.com", "+61 2 5550 0104", "Australia", "Sydney", "Regular", "Electronic", 5, 488.2, "2022-05-30", [["Wireless Earbuds", "2023-11-28", "Completed"]]),
  row(5, "Ava Thompson", "ava.thompson@example.com", "+1 555 0105", "United States", "Seattle", "VIP", "Games", 12, 1984.5, "2021-11-02", [["VR Headset", "2023-12-12", "Pending"], ["Game Controller", "2023-11-07", "Completed"]]),
  row(6, "Mia Schneider", "mia.schneider@example.com", "+49 89 5550106", "Germany", "Munich", "New", "Furniture", 1, 27.5, "2023-12-01", [["Desk Lamp", "2023-12-01", "Shipping"]]),
  row(7, "Ethan Brooks", "ethan.brooks@example.com", "+1 555 0107", "United States", "Chicago", "At Risk", "Electronic", 3, 214.3, "2022-01-17", [["Wireless Earbuds", "2023-07-04", "Completed"]]),
  row(8, "Louis Dubois", "louis.dubois@example.com", "+33 4 55 50 01 08", "France", "Marseille", "At Risk", "Games", 2, 93, "2022-08-23", [["Strategy Board Game", "2023-06-18", "Completed"]]),
  row(9, "Isla Nguyen", "isla.nguyen@example.com", "+61 3 5550 0109", "Australia", "Melbourne", "Regular", "Furniture", 4, 702.5, "2022-10-05", [["Standing Desk", "2023-11-20", "Completed"]]),
  row(10, "Liam Carter", "liam.carter@example.com", "+1 555 0110", "United States", "Denver", "New", "Games", 1, 59, "2023-11-25", [["Game Controller", "2023-11-25", "Completed"]]),
  row(11, "Emma Fischer", "emma.fischer@example.com", "+49 40 5550111", "Germany", "Hamburg", "Regular", "Electronic", 7, 845.6, "2021-09-14", [["Wireless Earbuds", "2023-12-06", "Completed"]]),
  row(12, "Jack Murphy", "jack.murphy@example.com", "+61 7 5550 0112", "Australia", "Brisbane", "New", "Furniture", 1, 319, "2023-12-10", [["Standing Desk", "2023-12-10", "Pending"]]),
];

// [month, new buyers, returning buyers], Jan–Dec 2023 (December to date).
export const retention = [
  ["Jan", 42, 61], ["Feb", 38, 66], ["Mar", 51, 70], ["Apr", 47, 82], ["May", 55, 78], ["Jun", 49, 88],
  ["Jul", 62, 91], ["Aug", 58, 97], ["Sep", 66, 103], ["Oct", 71, 112], ["Nov", 84, 126], ["Dec", 46, 74],
];
