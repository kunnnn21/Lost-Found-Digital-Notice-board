# Authors & Contributors

## Project Owner & Maintainer
- **Kunal Choudhary** (GitHub: [@kunnnn21](https://github.com/kunnnn21) · Email: `kunalknw21@gmail.com`)
  - **Role:** Project Owner, Lead Developer & Maintainer

---

## Scope of Work in This Repository
All components, architecture, and documentation in the **Lost & Found Digital Notice Board** repository were created and maintained under this project:

- **Backend API & Appwrite Integration (`app/server/`):**
  - Node.js + Express REST API (`/api/items`, `/api/items/search`, `/api/images/:fileId`, `/api/alerts`, `/api/activity`, `/api/auth/*`, `/api/moderator/*`, `/api/events`)
  - Appwrite Databases & Storage repository (`appwriteItemRepository.js`), provisioning script (`setupAppwrite.js`), real-time Server-Sent Events hub (`realtimeHub.js`), optional SMTP mailer (`mailer.js`), Appwrite Account & Desk Mode auth (`authService.js`), and Node test suite (`items.test.js`)
- **Frontend Web App (`app/client/`):**
  - React + Vite multi-tab UI (**Home**, **Lost Board**, **Claimed Items**, **Alerts & Desk**, **Report Item**)
  - Light & Dark theme toggle, full-screen **Zen Mode** with scannable QR code, category/type/date filters, claim confirmation & undo, privacy-masked contact relay, full-size image lightbox, printable QR notice flyers, and 30-day stale notice indicator
- **DevOps, CI & Documentation:**
  - Multi-stage `Dockerfile`, `render.yaml`, `app/client/vercel.json`, GitHub Actions CI (`.github/workflows/ci.yml`), Dependabot, Issue/PR templates, `CODEOWNERS`, `README.md` tutorial, `REQUIREMENTS.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `CHANGELOG.md`, and MIT `LICENSE`
