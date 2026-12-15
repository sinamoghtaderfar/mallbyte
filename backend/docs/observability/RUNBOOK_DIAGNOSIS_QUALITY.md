# AI Diagnosis — Evidence-first runbook (MallByte v3)

## Purpose
AI analysis assists triage; it does not fix Django code, prove root cause, change infrastructure, or make sensitive input safe to share. Groq Responses API is supported without the `store` parameter; OpenAI Responses API is supported with `store=false`. Only the two pinned HTTPS endpoints are eligible.

## Preconditions
- Operator has `request_observability_ai_diagnosis` and explicitly consents to external processing.
- Supply the key privately to both web and worker. `.env.docker` applies to backend-only development.
- Groq and OpenAI keys must NEVER be copied into logs, incidents, Git or tickets.
- At least one actual observation is required: a linked Error Log (with status, exception type, or redacted route template), or a separately opted-in description with at least 20 trimmed characters after scrubbing. A title alone is insufficient. `severity` and `status` alone are not diagnostic evidence.

## What is sent
- Case severity and status (administrative metadata)
- Only actually observed exception type, HTTP status, privacy-minimized static route template
- Optional, consented title and description through best-effort scrubbing (not guaranteed PII removal)
- The egress scrubber covers common credential formats, DSNs, private keys, long opaque tokens and IP patterns. Treat remaining text as sensitive and review it manually.
- Explicit list of unavailable fields

No traceback, raw exception message, query string, IP, emails, identity, credentials, raw HTTP body, or environment variable dump should be sent. **Before opting in to send description, manually inspect the text for identifying information, secrets or business-sensitive details.** Avoid real customer information even with automatic scrubbing.

## Procedure
1. Confirm actual log record or a specific privacy-reviewed description exists.
2. In Incident, choose **Diagnose**, explicitly consent; `include_description` only after review.
3. Check task: `queued` → `running` → `succeeded` / `failed`.
4. Read report as *hypotheses*, compare to actual logs/metrics; independently verify before mitigation.
5. Do not paste the complete traceback, authorization header, environment values or customer data into an Incident to improve the report.

## 400 'Insufficient diagnostic evidence'
Link a real Error Log with nonempty diagnostic fields, OR provide a meaningful, sanitized incident description and explicitly opt in to its external processing. No external request is made for evidence-free cases.

## Provider problems
- `401`: invalid/revoked key; rotate and verify config, do not print key.
- `403`: account, policy or network restriction; inspect provider control plane. Never attempt circumvention.
- `429`: rate or free-tier limit; use native rate controls and wait for reset.
- Network/timeout: verify worker connectivity. No raw upstream bodies in logs.
- Emergency stop: set `OBSERVABILITY_AI_ENABLED=false` in the active backend environment, recreate `web` and `celery_worker`.

## Validation
Follow the [isolated mock test procedure](RUNBOOK_AI_DIAGNOSIS.md#isolated-tests). Live provider checks send data and may incur charges.
