# Neuronix Admin: Company Administration & Document Portal

Create, manage, store and download official company documents (quotations, internship letters,
internship certificates, offer letters, MOUs) from forms, using your reference templates.

- **Frontend:** React (Vite), Tailwind CSS, Lucide icons
- **Backend:** Node.js, Express, MongoDB (Mongoose), JWT auth
- **Documents:** HTML templates → PDF (headless Chrome/Edge via puppeteer-core) and DOCX; uploaded `.docx` templates via docxtemplater

## Requirements
- Node.js 20+
- MongoDB 6+ (local or Atlas). In development you may leave `MONGODB_URI` empty to use a throw-away in-memory database.
- Google Chrome, Microsoft Edge or Chromium installed (used to render PDFs). Set `CHROME_PATH` if it is not auto-detected.
- Optional: LibreOffice (`SOFFICE_PATH`) to produce PDFs from uploaded DOCX templates.

## Setup
```bash
cd backend
cp .env.example .env        # then edit values (see below)
npm install

cd ../frontend
npm install
```

## Run in development
```bash
# terminal 1
cd backend && npm run dev          # http://localhost:5000
# terminal 2
cd frontend && npm run dev         # http://localhost:5173  (proxies /api to the backend)
```
Sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env` (first start creates this admin if none exists;
with no password set in development it is `ChangeMe@12345`). Change it under **Company settings**.

Optional sample data (development only): `cd backend && npm run seed`.

## Environment variables (`backend/.env`)
| Variable | Purpose |
|---|---|
| `PORT` | API port (default 5000) |
| `MONGODB_URI` | MongoDB connection string. **Required in production** |
| `JWT_SECRET` | Long random string. **Required in production** |
| `JWT_EXPIRES_IN` | Token lifetime (default `8h`) |
| `CLIENT_ORIGIN` | Allowed browser origin in production (CORS) |
| `PUBLIC_URL` | Public base URL; used in certificate QR codes (`/verify/<id>`) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | First admin account. `ADMIN_PASSWORD` required in production on first start |
| `CHROME_PATH` | Chrome/Edge/Chromium executable for PDF rendering |
| `SOFFICE_PATH` | Optional LibreOffice for DOCX → PDF |
| `STORAGE_DIR` | Where templates, images and generated files are kept (default `backend/storage`) |
| `MAX_UPLOAD_MB` | Upload size limit (default 8) |

## Production deployment (single server)
```bash
cd frontend && npm run build        # creates frontend/dist
cd ../backend
NODE_ENV=production npm start       # serves the API and the built frontend on PORT
```
Put it behind HTTPS (nginx/Caddy), set a strong `JWT_SECRET`, a real `MONGODB_URI`, `PUBLIC_URL` and
`CLIENT_ORIGIN`, and back up both MongoDB and `STORAGE_DIR`. On Linux install Chromium
(`apt install chromium`) and set `CHROME_PATH=/usr/bin/chromium`.

## Using the portal
1. **Create** a document from the sidebar: pick a template → fill the form → **Preview** (actual layout) → edit if needed → **Generate**.
2. Download **PDF / DOCX** from the confirmation screen or **Documents** (search, filter, edit, regenerate, change status, delete).
3. **Templates:** upload your own `.html` or `.docx`, map placeholders to form/company fields, set a default per type, replace the file later.
   Built-in templates reproduce the supplied Neuronix references (quotation, certificate, letter, MOU).
4. **Company settings:** name, address, GSTIN, signatory, bank details, logo, signature, stamp. These flow into all templates.
5. Certificates carry a QR code that opens a public verification page (`/verify/<id>`).

### Writing templates
HTML templates use Handlebars: `{{studentName}}`, `{{company.name}}`, `{{issueDateFmt}}`, `{{money amount}}`,
`{{#each items}}…{{/each}}`. Every date field also has `…Fmt` ("7 December 2026") and `…Short` ("07/12/2026").
Images are `company.logo`, `company.signature`, `company.stamp`, `company.watermark` (use as `<img src="{{company.logo}}">`).
Calculated values (quotation totals, certificate duration, etc.) are available at the top level and under `computed`.
DOCX templates use `{{placeholder}}` text and `{{#items}}…{{/items}}` loops.
Download a built-in template from the Templates page ("Source") as a starting point.

## Project structure
```
backend/src
  config/       env, db, document type definitions (single source of truth for forms/validation/models)
  models/       Mongoose models (generated per document type + AdminUser, CompanySettings, DocumentTemplate, GeneratedDocument, AuditLog)
  routes/       REST API   middleware/  auth, uploads, errors
  services/     templateEngine, pdf, documentService, numbering, calc, storage, audit
  templates/    built-in HTML templates and partials
frontend/src    pages/, components/, api client, auth context
```

## Tests
`cd backend && npm test` runs an end-to-end suite (auth, validation, full create→preview→generate→download for all five document types) against an in-memory MongoDB.

## Security notes
bcrypt password hashing, JWT-protected API, login rate limiting + lockout, server-side validation, upload type/size checks
(magic-number sniffing), path-traversal-safe storage, sandboxed previews, templates rendered with scripts and network disabled, audit log.

## Deploying on Coolify

The repo root has a `Dockerfile` (builds the frontend, installs Chromium for PDFs, runs the API and serves the UI on port 5000).

1. **Database**: in your Coolify project, add a **MongoDB** resource. Copy its *internal* connection URL (it looks like `mongodb://user:pass@<service-name>:27017/neuronix_admin?authSource=admin`).
2. **Application**: *New Resource → Public/Private Repository*, pick this repo, Build Pack **Dockerfile**, port **5000**, and set your domain (HTTPS is automatic).
3. **Environment variables** (Configuration → Environment Variables):

   | Variable | Value |
   |---|---|
   | `MONGODB_URI` | the URL from step 1 |
   | `JWT_SECRET` | a long random string (`openssl rand -hex 48`) |
   | `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` | first admin account (created on first start only) |
   | `PUBLIC_URL` | `https://your-domain` (used in certificate QR codes) |
   | `CLIENT_ORIGIN` | `https://your-domain` |

   `NODE_ENV`, `PORT`, `CHROME_PATH`, `STORAGE_DIR` (`/data/storage`) and `BACKUP_DIR` (`/data/backups`) are already set in the image.
4. **Persistent storage** (important, or generated files vanish on every redeploy): add a volume mounted at **`/data`**. It holds the generated documents, uploaded templates and the backups folder.
5. Deploy. The health check is `/api/health`. Sign in with the admin account, then fill in *Settings → Company*.

Notes:
- Backups write to `/data/backups` on the same volume. For real safety also enable Coolify's own volume/database backups (to S3), or point `BACKUP_DIR` at a second mounted volume.
- PDFs for uploaded **.docx** templates need LibreOffice. Add a build argument `INSTALL_LIBREOFFICE=1` (Configuration → Build → Build Arguments) and set `SOFFICE_PATH=/usr/bin/soffice`.
- Run a single instance only (the PDF browser and file storage are per container).
