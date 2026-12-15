# Copilot instructions

Mallbyte is a multi-seller marketplace laboratory implemented as a modular monolith: Next.js 16/React 19 in `frontend/`, Django 5.2/DRF in `backend/`, PostgreSQL, Redis and Celery. Begin with `README.md` and `docs/architecture/CURRENT.md`; trust current source and tests over older evidence.

- Keep changes inside the owning Django app or frontend feature. Django is authoritative for permissions, business state and API contracts. An API change must update its frontend caller and schema annotations/contract tests.
- Preserve authentication, OTP hashing, MFA, RBAC, transaction and row-lock guarantees; mock payments; and the four locales (`en`, `fa`, `de`, `tr`). Do not claim planned Power BI, ERP or n8n capabilities are implemented.
- Keep changes scoped. Do not edit `business-intelligence/` or Power BI/ERP material without an explicit request. Never add secrets, tokens or personal data to source, tests, docs or logs.
- Use the design kit and existing patterns. Add translations to all four locale catalogs. Preserve the modular monolith; do not introduce a payment provider or service topology change as incidental work.
- Backend tests may clear Redis and enqueue Celery work: run them only against isolated databases, cache, broker and result storage. Follow `docs/linux-verification.md` for a disposable Compose project. Frontend Vitest tests use mocked HTTP.
- Report checks actually run and environmental limits. Do not commit, push, merge, deploy or rewrite history unless explicitly authorized.

Load the relevant skill in `.github/skills/` for specialized workflows; see `docs/engineering/COPILOT_SKILLS_GUIDE.md`. Defer to current code and linked project references where a skill is incomplete or stale.
