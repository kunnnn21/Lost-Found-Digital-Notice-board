# Lost & Found Digital Notice Board (MVP)

A full-stack Lost & Found Digital Notice Board built with **React (Vite)**, **Node.js + Express**, and **Appwrite** (Databases + Storage).

## Features
- **Report Item**: Modal form with **Item Name**, **Location Found**, **Contact Email**, and an optional **Image** upload (stored in Appwrite Storage).
- **The Board**: Responsive grid displaying all items with status `"Lost"`, ordered newest first.
- **Search API**: Debounced search bar backed by `GET /api/items/search?q=...` (for example, typing `"Keys"` queries the Appwrite database for matching `"Lost"` items across `itemName` and `locationFound`).
- **Claim Button**: Clicking **Claim Item** calls `PATCH /api/items/:id/claim`, updates the item's status in Appwrite from `"Lost"` to `"Claimed"`, and immediately removes it from the active board.

## Project Structure
```text
├── client/                  # React + Vite frontend
│   ├── src/
│   │   ├── api/itemsApi.js
│   │   ├── components/
│   │   │   ├── ItemCard.jsx
│   │   │   └── ReportItemModal.jsx
│   │   ├── App.jsx
│   │   └── index.css
│   └── vite.config.js
├── server/                  # Express + Appwrite REST API
│   ├── scripts/
│   │   └── setupAppwrite.js # Idempotent Appwrite DB, collection, index & bucket setup
│   ├── src/
│   │   ├── config/
│   │   ├── repositories/
│   │   ├── routes/items.js
│   │   ├── app.js
│   │   └── index.js
│   └── tests/items.test.js
└── package.json
```

## Setup

### 1. Configure Appwrite Credentials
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
```

> Make sure your Appwrite API key has scopes for **Databases** (`databases.*`, `collections.*`, `attributes.*`, `indexes.*`, `documents.*`) and **Storage** (`buckets.*`, `files.*`).

### 2. Provision Appwrite Schema & Bucket
Run the included setup script once to automatically create the database, `lost_items` collection, attributes, search/status indexes, and `lost_item_images` bucket:

```bash
npm run setup:appwrite
```

**Schema created:**
- `itemName` (string, 120, required) — fulltext indexed
- `locationFound` (string, 160, required) — fulltext indexed
- `contactEmail` (email, required)
- `status` (enum: `Lost` | `Claimed`, required) — key indexed
- `imageFileId` (string, 64, optional)

### 3. Run the App
Start both the Express API (`http://localhost:5000`) and the React frontend (`http://localhost:5173`):

```bash
npm run dev
```

## API Endpoints
- `GET /api/health` — Returns server & Appwrite configuration status
- `GET /api/items` — Lists all `"Lost"` items (supports optional `?q=`)
- `GET /api/items/search?q=Keys` — Queries Appwrite for `"Lost"` items matching the query
- `POST /api/items` — Creates a `"Lost"` item (`multipart/form-data` with optional `image`, or JSON)
- `PATCH /api/items/:id/claim` — Updates `status` from `"Lost"` to `"Claimed"`
- `GET /api/images/:fileId` — Streams an uploaded item image from Appwrite Storage

## Tests & Build
```bash
npm test          # Runs Express API unit/integration tests
npm run build     # Builds the React frontend for production
```
