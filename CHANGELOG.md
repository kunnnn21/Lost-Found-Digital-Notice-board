# Changelog

All notable changes to the **Lost & Found Digital Notice Board** are documented in this file.

## [1.0.0] - 2026-12-18
### Added
- **Appwrite Backend (`app/server`)**: Express REST API backed by Appwrite Databases and Storage (`lost_items`, `alert_subscriptions`, `activity_logs`, `lost_item_images`), automated setup script (`npm run setup:appwrite`), and Node test suite.
- **Multi-Tab React UI (`app/client`)**: **Home** landing page with live analytics, **Lost Board**, **Claimed Items**, **Alerts & Desk**, and **Report Item** tabs, plus **Light / Dark** theme toggle.
- **Zen Mode**: Full-screen public display mode with live clock, scannable QR code, and real-time SSE updates (`/api/events`).
- **Discovery, Verification & Moderation**: Category/type/date filters, Search API (`GET /api/items/search?q=...`), claim confirmation modal & undo claim, privacy-masked contact relay with optional SMTP (`nodemailer`), keyword alerts, Appwrite Account sign-in, Desk Mode moderation, and CSV export.
- **UX Polish**: Full-size image lightbox, printable QR notice flyers (`@media print`), 30-day stale notice indicator, and 1-click stale archiving (`POST /api/items/archive-stale`).
- **Repo & CI Standards**: MIT `LICENSE`, `README.md` tutorial, `REQUIREMENTS.md`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `.editorconfig`, `.github/workflows/ci.yml`, issue/PR templates, and Dependabot configuration.
