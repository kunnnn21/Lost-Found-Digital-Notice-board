# Security Policy

## Reporting a Vulnerability
If you discover a security issue in this project, please **do not open a public GitHub issue** with sensitive exploit details. Instead, report it privately to the repository maintainer (`kunnnn21`) via GitHub private vulnerability reporting or email (`kunalknw21@gmail.com`).

Please include:
- A clear description of the vulnerability and affected file(s)
- Steps to reproduce or a minimal proof of concept
- Potential impact and any suggested remediation

## Deployment Security Checklist
Before deploying this application publicly:
1. **Never commit secrets:** Keep `app/server/.env` untracked (covered by `.gitignore`).
2. **Enforce Manager team permissions:** Run `npm run setup:appwrite` so `Permission.delete` on all collections and the storage bucket is restricted to `Role.team('managers')` instead of `Role.any()`, and only add trusted managers to the `managers` team in Appwrite Auth. Leave `MODERATOR_PASSCODE` unset unless you explicitly need a server-side Express passcode.
3. **Restrict CORS:** Set `CLIENT_ORIGIN` in `app/server/.env` to your exact production frontend URL.
4. **Scope Appwrite API keys:** Only grant the **Databases** and **Storage** scopes listed in [REQUIREMENTS.md](REQUIREMENTS.md).
5. **Use HTTPS:** Serve both the frontend and Express API behind HTTPS in production.
