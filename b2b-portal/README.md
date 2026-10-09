# Company portal

Run `npm ci` and `npm run dev` to open the company portal on port 5174. API requests default to `/api/v1`; Vite proxies `/api` to `http://localhost:5000`. Set `VITE_API_BASE_URL` to override the API base URL.

After company login, open the account menu and choose **Company Profile** (`/profile`). The page reads the authenticated company's profile with `GET /api/v1/company/profile`. Company name, contact person, phone, and address can be edited with `PATCH` to the same endpoint. Email and status remain read-only because the existing update repository does not persist them. Previously populated contact fields cannot be cleared because the backend preserves their old values for empty input.

The page includes loading, empty and error states, retry, validated editing, cancel, save feedback, and responsive light/dark layouts. Requests use the existing in-memory bearer session; no company ID is accepted from the URL or sent in the update payload. The page requires a partner account with a valid company ID and rejects responses for any other company.

## Company documents (COM-007)

The account menu also provides **Company Documents** (`/documents`). This authenticated page currently explains that document access and uploads are unavailable. It does not claim that the company has no submitted documents, display illustrative documents as real data, or offer an upload/download action without a supported API.

The existing backend only implements driver-owned documents at `GET/POST /api/v1/drivers/:id/documents`. These use a driver ID and accept document URL metadata with `license` or `identity` types. They are not a company-document API and are not called by this page. No company-owned document model, file upload limits, or authorized private download endpoint exists in this repository.

Before the document workflow can be connected, the team must confirm:

- The company-document endpoints and authenticated ownership rules for listing, upload, viewing/downloading, and any resubmission workflow.
- Supported company document types, file MIME types/extensions, maximum sizes, and how files are transferred.
- The response fields and actual verification statuses, including rejection reasons and expiry dates when supported.
- How private file access is authorized, such as authenticated downloads or short-lived signed URLs.

| Requirement | Current status |
| --- | --- |
| COM-006: profile navigation, API display/editing, UI states, responsive layout | Implemented using the existing API client and authentication context |
| COM-006: backend ownership enforcement | Existing backend limitation described below; frontend checks alone cannot satisfy this criterion |
| COM-007: accessible Company Documents page | Implemented with an accurate unavailable state |
| COM-007: list, upload, verification status, private view/download, ownership | Pending a confirmed company-document API and document requirements |

## Existing API security limitation

No backend files were changed. The existing profile controller uses `req.user?.company_id || 1` and only a JWT guard. The frontend blocks missing company IDs and non-partner accounts, but it cannot enforce server-side authorization against direct API callers. Fully enforcing tenant isolation requires a separate backend change to remove that fallback and require a company role and company ID.

## Verification

- `npm run build` — TypeScript and production build.
- `npm run lint` — frontend lint.
- `npm test` — auth and company profile validation/service contracts using mocked Axios adapters.
- `npm run test:responsive` — browser integration and responsive checks with mocked APIs. Install the Playwright Chromium browser first if unavailable (`npx playwright install chromium`), or set `PLAYWRIGHT_CHANNEL` to an installed browser channel.

This branch restores the frontend entry point, styles, package files, and shared auth components removed by the preceding commit, so the portal can build and the new profile route can run. Existing uncommitted deletions in the original checkout are preserved separately.
