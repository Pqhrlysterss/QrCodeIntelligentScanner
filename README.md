# QScans — Intelligent QR & Barcode Workspace

QScans is the QR Code Intelligent Scanner project for **www.qscans.top**.

## Current repository status

This repository contains the first web/desktop application foundation:
- Responsive React + Vite workspace interface
- QR code generation from links and text
- Code 128 barcode generation
- PNG download for generated codes
- Electron desktop wrapper with context isolation and sandbox enabled
- GitHub Actions workflow for a Windows MSIX Store package build

The current UI is a foundation, not a completed migration of the previous Softr application. Authentication, user database, document conversion/storage, payments, subscriptions, Adsterra placements, Cloudflare services and admin operations still require secure backend implementation and testing. Do not place production secrets in this public repository.

## Run locally

```bash
npm install
npm run dev
```

## Windows desktop development

```bash
npm install
npm run build
npm run start:desktop
```

## Build a Microsoft Store package

The workflow **Windows MSIX Package** runs on GitHub Actions for pushes to `main` and manual dispatch. It builds on Windows and uploads generated `.msixupload` / `.msix` files as a workflow artifact.

The Store identity is configured from the identity values supplied in Partner Center:
- Identity: `QhrlysterssPsalms.QrCodeIntelligentScanner`
- Publisher: `CN=B018550A-FE61-49E6-AE0C-B3B66ADA8E24`
- Publisher display name: `Qhrlysterss Psalms`

A successful workflow run and a real artifact are required before uploading to Partner Center. The Store may perform final signing and certification. Check the generated manifest identity against Partner Center before submission.

## Security and production readiness

- Keep API keys, Stripe secrets, database credentials, signing certificates and tokens in deployment secrets / environment variables, never in source files.
- Connect authentication and database APIs through server-side endpoints with authorization checks.
- Validate file uploads, apply size/type limits, and use private storage for user documents.
- Test the Windows package on a clean Windows machine and verify the Store package identity before submission.


Windows packaging workflow: npm dependency caching is intentionally disabled until a lockfile is committed.

## GitHub Pages preview

The **Deploy QScans preview to GitHub Pages** workflow builds the Vite frontend and deploys the static `dist` output when changes are pushed to `main` or the workflow is run manually. The custom domain is set to `app.qheystv.co.uk`; create a DNS CNAME record for `app` pointing to `Pqhrlysterss.github.io` and enable HTTPS in the repository's Pages settings after DNS propagates.

GitHub Pages only serves static files. It does not run this repository's `/api/*` serverless handlers, so sign-in, streaming catalogue, payments, and other API-backed features need a separate backend before they can work in this preview.
