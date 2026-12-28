# LinkUpApp (frontend)

Ionic React + TypeScript + Capacitor client for LinkUp: dating / friends /
social discovery with a separate, clearly labelled AI companion mode.

## API configuration — `VITE_API_BASE_URL` (only variable)

The backend origin is configured with exactly one build-time env var:

```bash
VITE_API_BASE_URL=https://api.example.com
```

- Origin only (scheme + host + optional port). Do **not** append `/api`:
  REST is derived as `${VITE_API_BASE_URL}/api` and the WebSocket/SockJS
  endpoint as `${VITE_API_BASE_URL}/chat` (`src/config/api.config.ts`), so
  an HTTPS origin also gives secure WebSocket transport.
- **Production builds fail fast** (`vite.config.ts` +
  `src/config/apiBaseUrl.ts`) if the variable is missing, not HTTPS, or
  points at localhost/loopback. A production bundle must never silently
  ship pointing at a developer machine or plain HTTP.
- Development may omit it (defaults to `http://localhost:8081`) or set a
  LAN IP in `.env.local` for a real device/emulator. See `.env.example`.
- The old name `VITE_API_HOST` is not read anywhere; do not use it.

```bash
npm ci
npm run dev            # development, localhost backend by default
CI=true npm run test.unit -- --run
npm run lint
VITE_API_BASE_URL=https://api.example.com npm run build   # production
```

## AI companion disclosure

Random chat matches people by default. AI companion mode is a separate,
explicit opt-in toggle in the random-chat preferences (default **off**);
only then does the client send `aiFallback: true` on `/app/random/join`.
When matched, the partner is labelled from the backend `partnerKind`
event: AI partners always show **“AI companion — fictional character”**
(status line + persistent banner) and are never labelled “Registered
member”; human guests show “Guest” and human members show “Registered
member” (`src/pages/randomchat/partnerIdentity.ts`).

## Guest chat and the 18+ gate

This app has **no guest-creation UI**: every screen here requires a
registered account, and registered onboarding collects date of birth with
backend 18+ enforcement. Guest sessions exist only on the backend
(`POST /api/random/guest`, used by website guests who share the random-chat
pool and are labelled “Guest” above).

Any guest-creation UI (website or a future screen here) **must** require
an explicit, unticked-by-default 18+ attestation checkbox before creating
a guest session, and must send it as the boolean field
`ageConfirmed18Plus` in the create-guest request body:

```json
{ "displayName": "…", "ageConfirmed18Plus": true }
```

The backend is responsible for rejecting guest creation when
`ageConfirmed18Plus` is not `true`; the checkbox alone is not enforcement.

## Moderation (admin)

Accounts with role `ADMIN` get a **Settings → Moderation queue** entry
(hidden for everyone else; the backend still enforces ADMIN on every
request and 403s are shown in-page, not treated as a logout). It consumes:

- `GET /api/moderation/reports`
- `POST /api/moderation/reports/{id}/review`
- `POST /api/moderation/users/{publicId}/suspend` — `{ reason, days? }`
- `POST /api/moderation/users/{publicId}/ban` — `{ reason }`
- `POST /api/moderation/users/{publicId}/reinstate`

Guest/AI report targets have no registered account, so suspend/ban/
reinstate are disabled for them in the UI.
