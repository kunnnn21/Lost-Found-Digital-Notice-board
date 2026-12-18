# Lost & Found Digital Notice Board

A full-stack Lost & Found Digital Notice Board built with **React (Vite)**, **Node.js + Express**, and **Appwrite** (Databases, Storage, and Account Auth).

## Features
- **Home Landing Page**: Outdoor & campus bulletin hero, live analytics (**Active**, **Claimed**, **Return Rate %**), clickable category breakdown, quick search, and latest notices.
- **Multi-Tab Interface**: **Home**, **Lost Board**, **Claimed Items**, **Alerts & Desk**, and **Report Item**, plus a **Light / Dark** theme toggle.
- **Zen Mode (Public Signage)**: Full-screen, distraction-free display with a scannable **QR code**, live clock, and real-time updates.
- **Report Item**: Post **Found** or **Lost** notices with **Category**, **Item Name**, **Location**, **Contact Email**, optional **Description**, and optional **Image** upload (stored in Appwrite Storage).
- **Search & Filters**: Debounced Search API (`GET /api/items/search?q=...`) backed by Appwrite queries, plus category, notice type, and date (`Today`, `This Week`) filters.
- **Claim Verification & Undo**: Confirmation modal capturing claimer name/email/notes, updating status from `"Lost"` to `"Claimed"`, plus an **Undo Claim** option on the Claimed Items tab.
- **Privacy-Masked Contact Relay**: Public cards mask poster emails and provide a **Contact / Message** modal (`POST /api/items/:id/contact`) with optional SMTP delivery (`nodemailer`) and in-app activity logging.
- **Keyword Alerts & Real-Time SSE**: Subscribe to keyword alerts (e.g., `"Keys"`), view the live activity feed, and sync open tabs automatically via Server-Sent Events (`/api/events`).
- **Appwrite Auth & Moderator Desk Mode**: Sign up / sign in via Appwrite Account (`POST /api/auth/register`, `/api/auth/login`), unlock Moderator Desk Mode (`MODERATOR_PASSCODE`) to flag/approve or delete notices, and export all records as CSV (`GET /api/items/export.csv`).

## Project Structure
```text
├── client/                  # React + Vite frontend
│   ├── src/
│   │   ├── api/itemsApi.js
│   │   ├── components/
│   │   │   ├── ActionModals.jsx
│   │   │   ├── AlertsAndActivityTab.jsx
│   │   │   ├── HomeLanding.jsx
│   │   │   ├── ItemCard.jsx
│   │   │   ├── KioskView.jsx
│   │   │   └── ReportItemForm.jsx
│   │   ├── App.jsx
│   │   └── index.css
│   └── vite.config.js
├── server/                  # Express + Appwrite REST API
│   ├── scripts/
│   │   └── setupAppwrite.js # Idempotent Appwrite DB, collections, indexes & bucket setup
│   ├── src/
│   │   ├── config/
│   │   ├── repositories/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── app.js
│   │   └── index.js
│   └── tests/items.test.js
├── LICENSE                  # MIT License
└── package.json
```

## Setup

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Appwrite Credentials
Copy `server/.env.example` to `server/.env` and fill in your Appwrite values:

```env
PORT=5000
CLIENT_ORIGIN=http://localhost:5173

APPWRITE_ENDPOINT=https://cloud.appwrite.io/v1
APPWRITE_PROJECT_ID=your_project_id
APPWRITE_API_KEY=your_server_api_key
APPWRITE_DATABASE_ID=lost_and_found_db
APPWRITE_COLLECTION_ID=lost_items
APPWRITE_BUCKET_ID=lost_item_images

MODERATOR_PASSCODE=desk2026
```

> Make sure your Appwrite API key has **Databases** and **Storage** scopes.

### 3. Provision Appwrite Schema & Bucket
Run once to create the database, `lost_items`, `alert_subscriptions`, and `activity_logs` collections, attributes, indexes, and `lost_item_images` bucket:

```bash
npm run setup:appwrite
```

### 4. Run Locally
```bash
npm run dev
```
- **Frontend:** `http://localhost:5173`
- **API:** `http://localhost:5000`

*(On Windows PowerShell where `.ps1` scripts are restricted, use `npm.cmd` instead of `npm`.)*

## Tests & Production Build
```bash
npm test          # Runs Express API unit/integration tests
npm run build     # Builds the React frontend into client/dist
```

## Deployment
- **Backend (`server/`):** Deploy as a Node Web Service (e.g., Render or Railway) with `npm install` / `npm start` and your `server/.env` variables (`CLIENT_ORIGIN` set to your frontend URL).
- **Frontend (`client/`):** Deploy `client/` (e.g., Vercel or Netlify) with `npm run build` (`dist/`), setting `VITE_API_BASE_URL` to your deployed backend URL.

## License
This project is licensed under the [MIT License](LICENSE).
