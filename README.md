# Document Uploader — Office Web Portal (Next.js)

Browser-based office portal for **Document Uploader**, connected securely to the Render backend (`https://lipl-automata.onrender.com`).

## Features
- **Secure Server-Side Proxy:** `BACKEND_API_KEY` stays strictly in `.env.local` on the server (never exposed to browser JS).
- **Drag-and-Drop Upload & Side-by-Side Verification:** Upload JPG/PNG/WEBP/multi-page PDF (up to 10 MB), edit all 7 mirrored fields + 37 Indian states, auto-skip duplicate bills, and commit atomically.
- **Full History Table:** Search, filter (`Synced`, `Draft`, `Failed`, `Accepted`, `Not Accepted`), inline **✓ / ✕** approval toggles (scoped per employee ID), and live database deletion detection (`404`/`410`).
- **Office-Only Document Viewing & Download:** View original uploaded PDFs/images inline inside the invoice detail modal and download original bill files.
- **Month-Wise PDF Report Export:** Export `All Months` or any specific month to a clean landscape A4 PDF.
- **Persistent Not Accepted Reminder:** Alerts the user every time they open the portal while any `Not Accepted` bill remains in the database.
- **Companies View:** Lists synced company masters from `GET /companies`.

## Run Locally
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.

## Deploy (Vercel / Render)
Set these environment variables in your host (do **not** prefix with `NEXT_PUBLIC_`):
- `BACKEND_BASE_URL=https://lipl-automata.onrender.com`
- `BACKEND_API_KEY=<your_api_key>`
