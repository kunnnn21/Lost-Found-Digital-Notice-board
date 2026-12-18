# Project Requirements

This file documents all system prerequisites, Appwrite cloud/self-hosted requirements, environment variables, and npm package dependencies for the **Lost & Found Digital Notice Board**.

---

## 1. System & Runtime Requirements
- **Node.js:** `>= 20.0.0` (verified on `v26.13.0`)
- **npm:** `>= 10.0.0` (verified on `11.20.0`)
- **Git:** `>= 2.x` (optional, for version control)
- **Browser:** Any modern Chromium, Firefox, or Safari browser (supporting ES modules, Fetch, `EventSource` SSE, and `localStorage`)

---

## 2. External Service Requirements (Appwrite)
You need an **Appwrite Cloud** account ([cloud.appwrite.io](https://cloud.appwrite.io)) or a self-hosted Appwrite instance with:

### Required API Key Scopes (`APPWRITE_API_KEY`)
- **Databases:** `databases.read`, `databases.write`, `collections.read`, `collections.write`, `attributes.read`, `attributes.write`, `indexes.read`, `indexes.write`, `documents.read`, `documents.write`
- **Storage:** `buckets.read`, `buckets.write`, `files.read`, `files.write`

### Provisioned Resources (Auto-created via `npm run setup:appwrite`)
- **1 Database:** `lost_and_found_db`
- **3 Collections:**
  - `lost_items` (attributes: `itemName`, `locationFound`, `contactEmail`, `status`, `imageFileId`, `postType`, `category`, `description`, `claimedBy`, `claimerEmail`, `claimNote`, `claimedAt`, `postedByUserId`, `postedByName`, `moderationStatus`; indexes: `idx_status`, `idx_itemName_fulltext`, `idx_locationFound_fulltext`)
  - `alert_subscriptions` (attributes: `keyword`, `email`, `active`)
  - `activity_logs` (attributes: `eventType`, `itemId`, `itemName`, `recipientEmail`, `senderEmail`, `message`)
- **1 Storage Bucket:** `lost_item_images` (5 MB max file size; `.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`; read & create for `Role.any()`, delete restricted to `Role.team('managers')`)
- **1 Manager Team:** `managers` (create under **Auth → Teams** in Appwrite Console with Team ID `managers` and add authorized manager users)

---

## 3. Environment Variables

### Server (`app/server/.env` from `app/server/.env.example`)
| Variable | Required | Default / Example | Purpose |
| --- | --- | --- | --- |
| `PORT` | No | `5000` | Express API port |
| `CLIENT_ORIGIN` | No | `http://localhost:5173` | Allowed CORS origin(s) |
| `APPWRITE_ENDPOINT` | Yes | `https://<region>.cloud.appwrite.io/v1` | Appwrite API endpoint |
| `APPWRITE_PROJECT_ID` | Yes | — | Appwrite Project ID |
| `APPWRITE_API_KEY` | Yes | — | Server API key with DB & Storage scopes |
| `APPWRITE_DATABASE_ID` | Yes | `lost_and_found_db` | Appwrite Database ID |
| `APPWRITE_COLLECTION_ID` | Yes | `lost_items` | Main items collection ID |
| `APPWRITE_BUCKET_ID` | Yes | `lost_item_images` | Storage bucket ID |
| `APPWRITE_ALERTS_COLLECTION_ID` | No | `alert_subscriptions` | Keyword alerts collection ID |
| `APPWRITE_LOGS_COLLECTION_ID` | No | `activity_logs` | Activity log collection ID |
| `APPWRITE_MANAGER_TEAM_ID` | No | `managers` | Appwrite Team ID granted Manager/Delete rights |
| `MODERATOR_PASSCODE` | No | `""` (disabled) | Optional server-side passcode when Express is used |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | No | — | Optional SMTP email delivery |

### Client (`app/client/.env` from `app/client/.env.example`)
| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `VITE_API_BASE_URL` | No | `""` (uses Vite `/api` proxy in dev) | Express backend URL (optional if using Direct Appwrite mode) |
| `VITE_APPWRITE_ENDPOINT` | Direct mode | `https://cloud.appwrite.io/v1` | Appwrite API endpoint for standalone GitHub Pages |
| `VITE_APPWRITE_PROJECT_ID` | Direct mode | `""` | Appwrite Project ID (enables Direct Appwrite Web SDK mode) |
| `VITE_APPWRITE_DATABASE_ID` | No | `lost_and_found_db` | Appwrite Database ID |
| `VITE_APPWRITE_COLLECTION_ID` | No | `lost_items` | Main items collection ID |
| `VITE_APPWRITE_ALERTS_COLLECTION_ID` | No | `alert_subscriptions` | Keyword alerts collection ID |
| `VITE_APPWRITE_LOGS_COLLECTION_ID` | No | `activity_logs` | Activity log collection ID |
| `VITE_APPWRITE_BUCKET_ID` | No | `lost_item_images` | Storage bucket ID |
| `VITE_APPWRITE_MANAGER_TEAM_ID` | No | `managers` | Appwrite Team ID checked for Manager UI controls |

---

## 4. Package Dependencies

### App Root (`app/package.json`)
- `concurrently` (`^9.1.2`) — Runs Express API and Vite frontend concurrently in dev

### Backend (`app/server/package.json`)
- `express` (`^4.21.2`) — REST API & SSE server
- `node-appwrite` (`^14.1.0`) — Appwrite Server SDK for Databases & Storage
- `multer` (`^2.0.0`) — Multipart image upload parsing
- `cors` (`^2.8.5`) — Cross-origin middleware
- `dotenv` (`^16.4.7`) — `.env` loader
- `nodemailer` (`^10.6.7`) — Optional SMTP email transport

### Frontend (`app/client/package.json`)
- `react` (`^19.0.0`) & `react-dom` (`^19.0.0`) — UI framework
- `appwrite` (`^30.1.0`) — Appwrite Web SDK for standalone GitHub Pages mode
- `lucide-react` (`^0.475.0`) — Icon set
- `qrcode.react` (`^4.2.0`) — Scannable SVG QR codes for printable notice flyers
- `vite` (`^6.1.0`) & `@vitejs/plugin-react` (`^4.3.4`) — Dev server & bundler
