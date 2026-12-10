# Operasi Pengawas — Rekod Pelajar Lewat

Flat, GitHub-ready source package for the tardy report website.

## Put these files in GitHub

Extract every item in this ZIP directly into the **root** of a dedicated GitHub repository. Do not create a subfolder. Connect that repository to Netlify and use the repository root as the Netlify base directory.

The included `netlify.toml` builds the static site into `public/` and places the server functions and shared libraries into their Netlify folders. This addresses the deploy error where Netlify could not find `public`.

## Google setup

Use two Google spreadsheets:

1. **Records spreadsheet**: Apps Script creates the `Aspura` and `Aspuri` tabs and headers on first use. Each tardy student is saved as a row in the selected tab; students in one report share the report ID and Drive PDF link.
2. **Lookup spreadsheet**: include tabs named `Tingkatan 2`, `Tingkatan 3`, `Tingkatan 4`, `Tingkatan 5`, and `Pengawas`. Student tabs need `NAMA MURID` and `KELAS` headers. `Pengawas` needs `NAMA` and `TINGKATAN`. Headers can be in the first ten rows.

Create a Drive folder for PDFs; its name can be anything. Copy its folder ID. In Apps Script, paste the contents of this ZIP's root `Code.gs` into your project.

In Apps Script **Project Settings → Script Properties**, set:

- `RECORDS_SPREADSHEET_ID`: records spreadsheet ID
- `LOOKUP_SPREADSHEET_ID`: lookup spreadsheet ID
- `DRIVE_FOLDER_ID`: PDF folder ID
- `SHARED_TOKEN`: a long random secret

Run `authorizeServices` once and approve the requested Sheets and Drive access. Deploy as a web app executing as the owner, with access enabled for anonymous requests. The app validates every request using the shared token. Copy the deployed `/exec` URL.

## Netlify setup

Add these environment variables in Netlify:

- `APP_USERNAME`: `PENGAWAS`
- `APP_PASSWORD`: the password provided for this site
- `SESSION_SECRET`: a new random secret with at least 32 characters
- `APPS_SCRIPT_URL`: deployed Apps Script `/exec` URL
- `APPS_SCRIPT_SHARED_TOKEN`: same value as Apps Script `SHARED_TOKEN`

Keep real secrets out of GitHub. They are not included in this ZIP. After adding variables, trigger a new Netlify deploy. Netlify's base directory should remain the repository root.

Generate a session secret locally with Node.js:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

## Notes

The package is not connected to a live Google spreadsheet, Drive folder, Apps Script deployment, or Netlify site. The local preview, when run from a local server, is available at `/?preview`; preview mode disables record submission.
