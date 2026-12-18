# Contributing to Lost & Found Digital Notice Board

Thank you for helping improve this project!

## Development Setup
1. Follow [REQUIREMENTS.md](REQUIREMENTS.md) and the setup steps in [README.md](README.md).
2. Copy `app/server/.env.example` to `app/server/.env` and fill in your Appwrite credentials.
3. Install dependencies from `app/`:
   ```bash
   cd app
   npm run install:all
   ```
4. Start both the Express API (`:5000`) and Vite React app (`:5173`):
   ```bash
   npm run dev
   ```

## Before Opening a Pull Request
1. **Run API tests:**
   ```bash
   cd app && npm test
   ```
2. **Run production frontend build:**
   ```bash
   cd app && npm run build
   ```
3. **Verify provisioning script syntax:**
   ```bash
   node --check app/server/scripts/setupAppwrite.js
   ```
4. Make sure you have **not** committed any `.env` files or API keys.

## Code Conventions
- Follow the formatting in [.editorconfig](.editorconfig) (2-space indentation, UTF-8, LF line endings).
- Keep Appwrite database/storage calls encapsulated in `app/server/src/repositories/`.
- Keep API client helpers centralized in `app/client/src/api/itemsApi.js`.
