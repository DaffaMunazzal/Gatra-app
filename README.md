<div align="center">

# Gatra-App

**A local-first point-of-sale and store management desktop app for Indonesian small businesses (UMKM).**

![Tauri](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white)
![JavaScript](https://img.shields.io/badge/Vanilla_JS-ES_modules-F7DF1E?logo=javascript&logoColor=black)
![Rust](https://img.shields.io/badge/Rust-backend-000000?logo=rust&logoColor=white)
![Status](https://img.shields.io/badge/status-in_development-4353EB)

<img src="docs/dashboard.png" alt="Gatra-App dashboard with product activity, order chart, daily agenda, calendar and tasks" width="100%">

</div>

> [!NOTE]
> This is an early build. All data is mock data held in memory, so changes are lost when the app closes. SQLite storage is planned.

## Features

| Module | What it does |
| --- | --- |
| **Dashboard** | Latest product activity, orders and revenue chart (weekly, monthly, side by side), daily agenda, restock progress, calendar with colour marks and notes, monthly tasks |
| **Laporan** (Report) | Sales figures, customer habits, product statistics, customer locations |
| **Produk** (Products) | Catalog in table or grid view, search, filters, restock, bulk actions, CSV export |
| **Pelanggan** (Customers) | Buyer segments, retention chart, top spenders, profile drawer, CSV export |
| **Transaksi** (Transactions) | Income, expenses and refunds, cash flow chart, receipts, CSV export |
| **Faktur** (Invoices) | Line-item invoice builder, printable preview, overdue tracking |

The Dashboard is in Bahasa Indonesia with Rupiah formatting and the system clock. The other modules are still in English with US dollar sample data while they wait for migration.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/products.png" alt="Products catalog page"></td>
    <td width="50%"><img src="docs/transactions.png" alt="Transactions ledger page"></td>
  </tr>
  <tr>
    <td align="center">Products</td>
    <td align="center">Transactions</td>
  </tr>
</table>

## Tech stack

- **[Tauri 2](https://tauri.app/)** for the desktop shell
- **HTML, CSS and JavaScript** with no framework, no bundler and no build step
- **Semantic HTML** with keyboard support and ARIA labelling
- **Responsive layout** from narrow split-screen to widescreen

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) LTS
- [Rust](https://www.rust-lang.org/tools/install) stable
- [Tauri system dependencies](https://tauri.app/start/prerequisites/) (on Windows: Microsoft C++ Build Tools and WebView2)

### Run

```bash
git clone https://github.com/DaffaMunazzal/Gatra-app.git
cd Gatra-app
npm install
npm run tauri dev
```

### Build installers

```bash
npm run tauri build
```

The output lands in `src-tauri/target/release/bundle/`.

## Project structure

```text
.
├── src/                  # Frontend
│   ├── index.html        # App shell, all pages and dialogs
│   ├── dashboard.js      # Dashboard and page routing
│   ├── format.js         # Rupiah and date helpers
│   ├── *.js              # One module per page
│   ├── *-data.js         # Mock data
│   └── *.css             # Styles
├── src-tauri/            # Rust shell and Tauri configuration
├── docs/                 # Screenshots
└── BUSINESS_RULES.md     # Product decisions (Bahasa Indonesia)
```

## Roadmap

- [x] Dashboard in Bahasa Indonesia with Rupiah and live dates
- [ ] SQLite storage through Rust commands
- [ ] Migrate the remaining modules to Bahasa Indonesia and Rupiah
- [ ] Cost price (HPP) and gross profit per product
- [ ] Orders module
- [ ] Trash with 30-day soft delete
- [ ] Settings, reviews and help

Full rules are in [BUSINESS_RULES.md](BUSINESS_RULES.md).
