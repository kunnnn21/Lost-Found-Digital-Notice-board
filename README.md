# Lost & Found Digital Notice Board

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

A full-stack, real-time **Lost & Found Digital Notice Board** built with **React (Vite)**, **Node.js + Express**, and **Appwrite** (Databases, Storage, and Account Auth).

Traditional campus and neighborhood lost-and-found workflows rely on physical corkboards, scattered social posts, or manual spreadsheets—making it hard for owners to search active notices or know when an item has already been returned. This project replaces that friction with a centralized digital notice board where finders and owners can post lost or found belongings with photos, search instantly across item names and locations, subscribe to keyword alerts, and verify claims in one click.

Designed for both personal browsers and shared public screens, the application pairs an intuitive multi-tab workspace (**Home**, **Lost Board**, **Claimed Items**, **Alerts & Desk**, and **Report Item**) with a distraction-free **Zen Mode** featuring a scannable QR code and real-time Server-Sent Events (SSE) updates. Privacy-masked contact relays keep personal email addresses protected, while optional Moderator Desk Mode tools allow staff to review 30-day-old notices, moderate posts, print QR flyers, and export records to CSV.

> **Requirements:** See [REQUIREMENTS.md](REQUIREMENTS.md) for full runtime, Appwrite scope, environment variable, and package requirements.

---

## Table of Contents
1. [Features](#features)
2. [Architecture & Project Structure](#architecture--project-structure)
3. [Quick Start Installation](#quick-start-installation)
4. [Tutorial: How to Use the App](#tutorial-how-to-use-the-app)
5. [API Reference](#api-reference)
6. [Testing & Production Build](#testing--production-build)
7. [Deployment](#deployment)
8. [License](#license)

---

## Features
- **Home Landing Page**: Outdoor & campus bulletin hero, live analytics (**Active**, **Claimed**, **Return Rate %**), clickable category breakdown, quick search, and latest notices.
- **Multi-Tab Interface**: **Home**, **Lost Board**, **Claimed Items**, **All Notices**, **Alerts & Desk**, and **Report Item**, plus **Grid / List** view toggles and a **Light / Dark** theme toggle.
- **Zen Mode**: Distraction-free full-screen display with a scannable **QR code**, live clock, and real-time sync.
- **Report Item**: Post **Found** or **Lost** notices with **Category**, **Item Name**, **Location**, **Contact Email**, optional **Description**, and optional **Image** upload (stored in Appwrite Storage).
- **Search & Filters**: Debounced Search API (`GET /api/items/search?q=...`) backed by Appwrite queries, plus category, notice type, and date (`Today`, `This Week`) filters.
- **Claim Verification & Undo**: Confirmation modal capturing claimer details, updating status from `"Lost"` to `"Claimed"`, plus an **Undo Claim** option on the Claimed Items tab.
- **Privacy-Masked Contact Relay**: Public cards mask poster emails and provide a **Contact / Message** modal (`POST /api/items/:id/contact`) with optional SMTP delivery (`nodemailer`) and in-app activity logging.
- **Keyword Alerts & Real-Time SSE**: Subscribe to keyword alerts (e.g., `"Keys"`), inspect the activity feed, and sync all open tabs automatically via Server-Sent Events (`/api/events`).
- **Appwrite Auth & Moderator Desk Mode**: Sign up / sign in via Appwrite Account, unlock Desk Mode (`MODERATOR_PASSCODE`) to flag/approve or delete notices, and export all records as CSV.

---

## Architecture & Project Structure
```text
├── app/
│   ├── client/              # React + Vite frontend
│   │   ├── src/
│   │   │   ├── api/itemsApi.js
│   │   │   ├── components/
│   │   │   │   ├── ActionModals.jsx
│   │   │   │   ├── AlertsAndActivityTab.jsx
│   │   │   │   ├── HomeLanding.jsx
│   │   │   │   ├── ItemCard.jsx
│   │   │   │   ├── KioskView.jsx
│   │   │   │   └── ReportItemForm.jsx
│   │   │   ├── App.jsx
│   │   │   └── index.css
│   │   └── vite.config.js
│   ├── server/              # Express + Appwrite REST API
│   │   ├── scripts/
│   │   │   └── setupAppwrite.js # Idempotent Appwrite DB, collections, indexes & bucket setup
│   │   ├── src/
│   │   │   ├── config/
│   │   │   ├── repositories/
│   │   │   ├── routes/
│   │   │   ├── services/
│   │   │   ├── app.js
│   │   │   └── index.js
│   │   └── tests/items.test.js
│   └── package.json
├── .github/workflows/ci.yml    # Automated test & build CI pipeline
├── .github/workflows/pages.yml # GitHub Pages frontend deployment
├── CONTRIBUTING.md             # Contribution guidelines & PR checklist
├── REQUIREMENTS.md          # Complete runtime, Appwrite & dependency requirements
└── LICENSE                  # MIT License
```

---

## Quick Start Installation

### 1. Install Dependencies
```bash
cd app
npm run install:all
```

### 2. Configure Appwrite Credentials
Copy `app/server/.env.example` to `app/server/.env`:
```bash
cp server/.env.example server/.env
```
*(On Windows PowerShell: `Copy-Item server\.env.example server\.env`)*

Fill in your Appwrite project details from [cloud.appwrite.io](https://cloud.appwrite.io) (**Settings** for Project ID & Endpoint; **Overview → Integrations → API Keys** for a key with **Databases** and **Storage** scopes):
```env
PORT=5000
CLIENT_ORIGIN=http://localhost:5173

APPWRITE_ENDPOINT=https://<region>.cloud.appwrite.io/v1
APPWRITE_PROJECT_ID=your_project_id
APPWRITE_API_KEY=your_server_api_key
APPWRITE_DATABASE_ID=lost_and_found_db
APPWRITE_COLLECTION_ID=lost_items
APPWRITE_BUCKET_ID=lost_item_images

MODERATOR_PASSCODE=desk2026
```

### 3. Provision Appwrite Schema & Storage
Run once to create the database, `lost_items`, `alert_subscriptions`, and `activity_logs` collections, attributes, fulltext indexes, and `lost_item_images` bucket:
```bash
npm run setup:appwrite
```

### 4. Start the Application
```bash
npm run dev
```
*(On Windows PowerShell where `.ps1` scripts are restricted, use `npm.cmd run dev`.)*

Open **`http://localhost:5173`** in your browser (`http://127.0.0.1:5173` if your browser forces HTTPS on `localhost`).

---

## Tutorial: How to Use the App

<details open>
<summary><strong>1. Posting a Lost or Found Item</strong></summary>

1. Click **Report Item** in the tab bar (or **+ Report Item** in the top-right header).
2. Choose **I Found This** or **I Lost This** and select a **Category** (e.g. `Keys`, `Electronics`, `IDs & Wallets`).
3. Fill in **Item Name** (e.g. `Silver Car Keys`), **Location Found / Last Seen Location** (e.g. `Library 2nd Floor`), and **Contact Email**.
4. Optionally add a **Description** (identifying marks) and attach an **Image** (JPG, PNG, WEBP, or GIF up to 5 MB).
5. Click **Post to Board**. The item is saved in Appwrite (`status: "Lost"`) and appears immediately on the **Lost Board**.

</details>

<details open>
<summary><strong>2. Searching &amp; Filtering the Notice Board</strong></summary>

1. Open the **Home** tab or **Lost Board** tab.
2. Type a keyword such as **`Keys`** or **`Library`** in the search bar—the app queries Appwrite via `GET /api/items/search?q=Keys` and updates the grid.
3. Narrow results further using the **Category pills**, **Found / Lost** dropdown, and **Any Time / Today / This Week** date selector.

</details>

<details open>
<summary><strong>3. Contacting a Poster &amp; Claiming an Item</strong></summary>

1. **Contact privately:** Poster emails are masked on public cards (`f***@campus.edu`). Click **Contact** (or **Message**) on any card, enter your email and message, and send—the relay logs it in **Alerts & Desk** (and sends an email if SMTP is configured).
2. **Claim an item:** Click **Claim Item** on a card, enter your name (and optional email/verification note), and click **Confirm Claim**.
3. The item's status changes from `"Lost"` to `"Claimed"` in Appwrite, disappears from **Lost Board**, and moves to the **Claimed Items** tab.
4. **Undo an accidental claim:** Open **Claimed Items** and click **Undo Claim** on the card to restore it to the **Lost Board**.

</details>

<details>
<summary><strong>4. Subscribing to Keyword Alerts</strong></summary>

1. Open the **Alerts & Desk** tab.
2. Under **Keyword Alerts**, enter a keyword (e.g. `Keys`) and your email address, then click **Subscribe to Alert**.
3. Whenever a matching notice is posted, an alert match is recorded in the **Notification & Activity Feed** (and emailed if SMTP is configured).

</details>

<details open>
<summary><strong>5. Viewing Everything in All Notices &amp; Printing QR Flyers</strong></summary>

1. Open the **All Notices** tab (or switch any board to **List view** using the toggle next to **Refresh**) to see all `"Lost"` and `"Claimed"` items together in a table.
2. Click any photo to open the full-size lightbox, or click the **Printer** icon on an active notice to generate a printable **Lost / Found Flyer** with a scannable QR code.

</details>

<details open>
<summary><strong>6. Accounts, Manager Access &amp; CSV Export</strong></summary>

1. Delete, Flag/Approve, Stale Archiving, and CSV Export permissions are restricted to Appwrite users in the **`managers`** team (and enforced at the Appwrite database/storage level via `Role.team('managers')`).
2. To grant yourself Manager access, create a team with ID **`managers`** in Appwrite Console (**Auth → Teams**), add your account, and sign in via **Sign In** in the app header.

</details>

<details open>
<summary><strong>7. Switching Between Light &amp; Dark Themes</strong></summary>

- Click **Dark / Light** in the top-right header. Your choice is saved automatically in `localStorage`.

</details>

---

## API Reference
- `GET /api/health` — Server, Appwrite, and SMTP configuration status
- `GET /api/items` — List items (`?status=Lost|Claimed&category=...&postType=...&dateRange=all|today|week`)
- `GET /api/items/search?q=Keys` — Search Appwrite notices by keyword + filters
- `GET /api/items/analytics` — Live active/claimed counts, return rate %, and category counts
- `GET /api/items/export.csv` — Download CSV export *(requires Moderator token)*
- `POST /api/items` — Create a notice (`multipart/form-data` with optional `image`, or JSON)
- `PATCH /api/items/:id/claim` — Mark an item `"Claimed"` with optional claimer metadata
- `PATCH /api/items/:id/unclaim` — Restore a `"Claimed"` item to `"Lost"`
- `POST /api/items/:id/contact` — Send a private message to the item's poster
- `PATCH /api/items/:id/moderation` — Flag or approve a notice *(requires Moderator token)*
- `DELETE /api/items/:id` — Delete a notice and its stored image *(requires Moderator token)*
- `GET /api/images/:fileId` — Stream uploaded image from Appwrite Storage
- `GET /api/alerts`, `POST /api/alerts`, `DELETE /api/alerts/:id` — Keyword alert subscriptions
- `GET /api/activity` — Recent activity & notification log
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` — Appwrite Account auth
- `POST /api/moderator/unlock` — Verify `MODERATOR_PASSCODE` and issue Desk Mode token
- `GET /api/events` — Real-time Server-Sent Events (SSE) stream

---

## Testing & Production Build
Run inside `app/`:
```bash
npm test          # Runs Express API unit/integration tests (node --test)
npm run build     # Builds the React frontend into app/client/dist
```

---

## Deployment
- **Backend (`app/server/`):** Deploy as a Node Web Service using [render.yaml](render.yaml) (Render, Railway, or Fly.io) with Root Directory `app/server`, `npm install` / `npm start`, and your `app/server/.env` variables (`CLIENT_ORIGIN` set to your frontend URL).
- **Frontend (`app/client/` via GitHub Pages — Standalone Appwrite Mode):** [.github/workflows/pages.yml](.github/workflows/pages.yml) deploys `app/client/dist` automatically on pushes to `main`. In GitHub **Settings → Pages**, set **Source** to **GitHub Actions**. Then add `VITE_APPWRITE_ENDPOINT` and `VITE_APPWRITE_PROJECT_ID` under **Settings → Secrets and variables → Actions** (no Node server needed), and register your `*.github.io` domain under **Overview → Integrations → Platforms → Web** in the Appwrite Console.
- **Frontend (`app/client/` with Express Backend):** Deploy `app/server` via [render.yaml](render.yaml), then set `VITE_API_BASE_URL` to your Render backend URL.
- **Single-Container Docker:** Build and run both frontend and API together from one URL using [Dockerfile](Dockerfile) (`SERVE_STATIC=true`):
  ```bash
  docker build -t lost-and-found .
  docker run -p 5000:5000 --env-file app/server/.env lost-and-found
  ```

---

## Contributing
Contributions are welcome! Please review [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

---

## Author & Maintainer
- **Kunal Choudhary** ([@kunnnn21](https://github.com/kunnnn21)) — see [AUTHORS.md](AUTHORS.md).

---

## License
This project is licensed under the [MIT License](LICENSE).
