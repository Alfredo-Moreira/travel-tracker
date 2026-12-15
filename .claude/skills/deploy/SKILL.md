---
name: deploy
description: Deploy or configure Globetrotted on Vercel with MongoDB Atlas, Google OAuth and the NAS metrics stack; troubleshoot sign-in, database or metrics problems in production.
---

# Deploying

## Environment (Vercel → Settings → Environment Variables)

| Var | Notes |
|---|---|
| `AUTH_SECRET` | `npx auth secret` |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Google OAuth *Web application* client |
| `MONGODB_URI` | Atlas `mongodb+srv://…`; `MONGODB_DB` optional (default `globetrotted`) |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | `https://otel.<domain>` (Cloudflare Tunnel → collector :4318) |
| `OTEL_EXPORTER_OTLP_HEADERS` | `authorization=Bearer <OTEL_INGEST_TOKEN>` |

Never set `AUTH_DEMO` in production (ignored there, but keep it out).

## Checklist

1. Google console: redirect URI `https://<domain>/api/auth/callback/google` for every domain you use
   (production + custom domain). Preview deployments need their own URI or a fixed preview domain.
2. Atlas *Network Access*: `0.0.0.0/0` (Vercel has no static egress IPs) with a strong DB password,
   or the Vercel ↔ Atlas integration.
3. `npm run typecheck && npm run lint && npm test && npm run build` passes locally.
4. After deploy: sign in, set home, add a trip, open Recap, export once. Check Grafana for
   `globetrotted_auth_sign_ins` and `globetrotted_recap_exports`.

## Troubleshooting

- **`MONGODB_URI must be set in production`** → env var missing for that environment (Production vs Preview).
- **Google `redirect_uri_mismatch`** → add the exact callback URL shown in the error to the OAuth client.
- **No metrics** → `curl -i -X POST https://otel.<domain>/v1/metrics -H "authorization: Bearer <token>" -H "content-type: application/json" -d '{}'`
  should return 200 (401 = token mismatch, 403/302 = Cloudflare Access blocking — add a service token header).
- **Video export fails on a device** → it falls back to MediaRecorder; check `globetrotted_recap_exports{status="failed"}`
  by `method` and `globetrotted_client_errors{area="recap"}`.
