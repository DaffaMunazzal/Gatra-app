// Mock catalog. Replace with a Tauri command (invoke) when the Rust backend exists.
export const categories = {
  Electronic: { icon: "chip", tint: "blue", prefix: "EL" },
  Games: { icon: "game", tint: "green", prefix: "GM" },
  Furniture: { icon: "lamp", tint: "amber", prefix: "FR" },
};

const row = (id, name, sku, category, supplier, price, stock, threshold, rating, reviewCount) =>
  ({ id, name, sku, category, supplier, price, stock, threshold, rating, reviewCount, description: "" });

export const products = [
  row(1, "Wireless Earbuds", "EL-0024", "Electronic", "Nusa Tech Supply", 49.9, 24, 10, 4.8, 137),
  row(2, "Game Controller", "GM-0112", "Games", "Arcadia Distribution", 59, 58, 15, 5.0, 212),
  row(3, "Desk Lamp", "FR-0031", "Furniture", "Kayu Living Co.", 27.5, 16, 20, 4.6, 64),
  row(4, "Mechanical Keyboard", "EL-0041", "Electronic", "Nusa Tech Supply", 89, 42, 12, 4.7, 31),
  row(5, "4K Webcam", "EL-0057", "Electronic", "Nusa Tech Supply", 119, 7, 10, 4.3, 12),
  row(6, "Bluetooth Speaker", "EL-0063", "Electronic", "Sinar Audio", 39.9, 0, 10, 4.5, 19),
  row(7, "Racing Wheel", "GM-0128", "Games", "Arcadia Distribution", 189, 5, 8, 4.4, 9),
  row(8, "VR Headset", "GM-0133", "Games", "Arcadia Distribution", 349, 0, 5, 4.9, 42),
  row(9, "Strategy Board Game", "GM-0150", "Games", "Meja Main Studio", 34, 73, 20, 4.2, 27),
  row(10, "Ergonomic Chair", "FR-0045", "Furniture", "Kayu Living Co.", 229, 31, 8, 4.8, 22),
  row(11, "Standing Desk", "FR-0052", "Furniture", "Kayu Living Co.", 319, 12, 6, 4.6, 18),
  row(12, "Oak Bookshelf", "FR-0068", "Furniture", "Rimba Furnishing", 145, 9, 10, 4.1, 7),
];
