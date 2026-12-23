# LifeBook — Security Audit Report

Baseline audit of the actual codebase (Express + custom HMAC sessions, db.json/Supabase
vault, base64 uploads, Gemini AI, Razorpay). Method: full manual review of `server.ts`,
`server/*`, `src/api.ts`, `api/index.ts`, config/deploy files, plus `npm audit`,
`npm run audit:secrets`, and git-history secret scan. Severities use CVSS-style
qualitative ratings. Status column is updated as fixes land (see Final Status at bottom).

## Summary

The codebase already had meaningful hardening (scrypt password hashing, per-user
ownership filters on every CRUD route, enumeration-agnostic auth responses, OTP lockout,
admin-role gating, Razorpay HMAC verification, secret scanner in CI). This audit found
16 additional issues, none of which were previously exploited in-repo; 2 are HIGH.

## Prioritized findings

| # | Sev | Finding | Location | Impact | Fix | Verification |
|---|-----|---------|----------|--------|-----|--------------|
| 1 | HIGH | Wildcard CORS on all routes (`app.use(cors())`) | server.ts:57 | Any origin can invoke the API with a leaked token; amplifies XSS | Origin allowlist (APP_URL + dev localhost) | test asserts `access-control-allow-origin` |
| 2 | HIGH | Sessions cannot be revoked: password change / logout does not invalidate existing 7-day HMAC tokens | server.ts token model | Stolen or pre-change token stays valid for up to 7 days | `sessionsValidFrom` cutoff checked in middleware; new `POST /api/auth/logout` | new route test |
| 3 | HIGH | Guest (Legacy Key) sessions survive key rotation — rotation is presented as the revocation mechanism but old guest tokens still work | server.ts `/api/settings/legacy-key/regenerate`, authMiddleware | Ex-authorized family member retains read access to all shared content | `legacyKeyRotatedAt` cutoff for guest tokens | new route test |
| 4 | MED | `req.ip` behind Vercel/Render proxy is the proxy IP; `trust proxy` unset → auth rate limiter lumps all users into one 15/min bucket (trivial global login lockout) and audit IPs are wrong | server.ts:55,108 | DoS of login/registration for every user | `app.set("trust proxy", 1)` behind platform proxy | typecheck + routes check |
| 5 | MED | API error middleware returns raw `err.message` to clients | server.ts:113 | Internal paths/provider errors leaked | Generic 500 in production, detail in dev only | code + typecheck |
| 6 | MED | Unescaped user content (`msg.content`, names, titles) interpolated into outbound email HTML | server.ts manual + scheduler delivery | Stored HTML injection into emails sent from the app (phishing vector) | `escapeHtml()` in both templates; CRLF-stripped subjects | new unit check |
| 7 | MED | Uploads validated by extension only — no content-signature check; no per-file size cap beyond global body limit | server.ts `/api/upload` | Arbitrary bytes stored/served as media; policy bypass | Magic-byte sniff per type + explicit decoded-size cap | new route tests |
| 8 | MED | No rate/cost control on `/api/story/generate`, `/api/video/generate`, `/api/describe-image` | server.ts | Authenticated user can burn unlimited Gemini spend | Per-user per-minute AI cost limiter | new route test |
| 9 | MED | Razorpay webhook route documented (.env.example, README, `verifyWebhookSignature`) but absent — payments made when the browser never returns are captured without ever granting (or refunding) the plan | server.ts subscriptions | Lost payments; unfulfilled documented control | Implement `/api/subscription/webhook` with raw-body HMAC verification, idempotent grant | new route tests |
| 10 | MED | Supabase `vault_data` rows (all user PII/memories) stored as plaintext jsonb; documents claim "AES-256 vault" but nothing is encrypted at rest by the app | server.ts vault sync | Vault exposure on Supabase-key leak / provider breach | AES-256-GCM envelope for `db_value` when `VAULT_ENC_KEYS` set; decrypt-any-key/read-many for rotation; plaintext rows still readable (lazy migration) | new round-trip + tamper tests |
| 11 | MED | `PUT /api/settings/profile` allows changing email to an address already used by another account | server.ts settings | Duplicate identities per email → ambiguous OTP/password-reset lookup target | Reject duplicate/malformed email on profile change | new route test |
| 12 | MED | `/api/family-workspace` falls back to `db.familyGroups[0]` (another user's group) and `/api/organization/*` mutate/return the shared first org with no ownership check | server.ts | Cross-tenant read/write of family-group and org data | Scope fallback to a fresh per-user default; enforce `adminUserId` ownership | new route test |
| 13 | LOW | Login timing oracle (no scrypt work for unknown users); non-constant-time hash compare; `Math.random()` for legacy keys and OTPs | server.ts auth | Account enumeration by timing; weaker key/OTP entropy | Dummy-hash for unknown users, `safeEqual`, `crypto.randomInt` | code + tests |
| 14 | LOW | SMTP transport pins `tls.rejectUnauthorized: false` | server.ts sendEmail | SMTP credentials sent to an impostor server | Default true; explicit `SMTP_TLS_INSECURE=1` opt-out | code |
| 15 | LOW | Companion chat prompt sends the user's email and treats vault text as trusted instructions | server.ts `/api/chat` | Unnecessary PII to AI provider; prompt-injection leverage | Drop email from prompt; add untrusted-data fence instruction | code |
| 16 | LOW | Known-password demo accounts are auto-seeded by a test and seeder; 50 MB JSON body limit applied globally; `X-Powered-By` exposed; HSTS header missing in production | scripts/seed-demo-data.cjs, test/demo-accounts-check.ts, server.ts | Production backdoor if seeded; memory-pressure DoS; fingerprinting; no HTTPS downgrade protection | Seeder refuses under NODE_ENV=production; 50 MB limit scoped to upload routes only; disable x-powered-by; HSTS in production | code + routes check |

### Dependency advisories (`npm audit --omit=dev`)

| Package | Severity | Status |
|---|---|---|
| proxy-addr 2.0.7 (via express) | critical (IP spoofing) | patched via `npm audit fix` (2.0.8+) |
| nodemailer ≤10.0.8 (9.1.1 installed) | high (TLS servername reuse, DoS) | upgraded to fixed major |
| @fastify/busboy ≤3.2.1 (via firebase-admin) | high (DoS/CRLF) | patched via `npm audit fix` — firebase-admin is removed; this row should be revisited. |
| source-map-js ≤1.2.1 (via tailwind, dev) | high | patched via `npm audit fix` |
| @grpc/grpc-js (via firebase → firestore) | high | **Accepted risk**: the app uses only Firebase *Auth*; firestore is dead weight in the bundle and the vendor "fix" is a downgrade to firebase@9. Remove firestore by migrating off the meta-package when Firebase Admin is next touched. |

### Residual risks (accepted, documented)

- **Session tokens live in localStorage** (SPA architecture). Mitigated by CSP and the
  absence of third-party scripts; migrating to HttpOnly cookie sessions would be the
  upgrade path and is a larger architectural change.
- **`uploads` storage is public** (Supabase public bucket).
  Per-object signed URLs with short TTLs are the upgrade path; doing it now would break
  every URL already stored in user memories.
- **In-memory rate limiter + in-process scheduler** assume a single warm instance
  (already flagged in README with an Upstash-style upgrade path).
- **CSP still contains `unsafe-inline`/`unsafe-eval`** because the Vite dev runtime and
  Razorpay modal require them; tightening per-environment needs a prod-mode browser QA
  pass (test/browser-qa.mjs) and is tracked as follow-up.

## Production-readiness checklist

See the final section at the bottom of this file after remediation completes.
