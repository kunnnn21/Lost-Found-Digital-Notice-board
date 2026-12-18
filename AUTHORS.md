# Authors & Contributors

## Project Owner & Maintainer
- **Kunal Choudhary** (GitHub: [@kunnnn21](https://github.com/kunnnn21) · Email: `kunalknw21@gmail.com`)
  - **Role:** Project Owner, Lead Developer & Maintainer

The **Lost & Found Digital Notice Board** was conceived, architected, and built by **Kunal Choudhary** as an end-to-end community utility designed to replace scattered paper flyers and noisy group chats with a fast, searchable, and privacy-conscious digital bulletin system. Every layer of the repository—from database provisioning and real-time event streaming to responsive UI design and deployment automation—was crafted to work cleanly out of the box for campuses, parks, libraries, transit hubs, and shared workspaces.

---

## Scope of Work & Architectural Contributions

### Backend Engineering & Appwrite Integration (`app/server/`)
On the server side, Kunal designed a modular **Node.js + Express** REST API backed by **Appwrite** Databases, Storage, and Account Authentication. Rather than coupling route handlers directly to SDK calls, all persistence logic is encapsulated in `appwriteItemRepository.js`, which handles full-text search with automatic fallbacks, multi-criteria filtering, image storage proxying, stale-notice archiving, keyword alert matching, and activity logging. Supporting services include a Server-Sent Events hub (`realtimeHub.js`) for live cross-tab synchronization, an optional SMTP transport (`mailer.js`), HMAC-signed Moderator Desk authorization (`authService.js`), an idempotent setup script (`setupAppwrite.js`), and an automated `node --test` suite (`items.test.js`).

### Frontend Interface & Public Display Experience (`app/client/`)
On the client side, the application is built with **React** and **Vite** around a responsive, multi-tab workflow spanning **Home**, **Lost Board**, **Claimed Items**, **Alerts & Desk**, and **Report Item**. Special attention was given to everyday usability and accessibility: persistent **Light / Dark** theming without flash, a distraction-free **Zen Mode** tailored for public lobby or outdoor screens with a live clock and scannable QR code, full-size image lightbox previews, and printable notice flyers with `@media print` formatting. Privacy and trust are reinforced through masked poster emails, a direct contact relay modal, claim verification notes, undo-claim recovery, and 30-day stale-notice indicators.

### DevOps, Open-Source Governance & Documentation
To make the repository effortless to run, audit, and deploy anywhere, the project includes a clean `app/` workspace layout alongside complete GitHub community and CI/CD standards: a multi-stage `Dockerfile` with optional single-server static serving, `render.yaml` and `app/client/vercel.json` deployment blueprints, a GitHub Actions CI pipeline (`.github/workflows/ci.yml`), Dependabot dependency updates, structured Issue and PR templates, `CODEOWNERS`, `REQUIREMENTS.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `CHANGELOG.md`, an encapsulated tutorial in `README.md`, and the MIT `LICENSE`.
