# Runtime security maintenance

**1 January 2027.** The advisories and releases were read again. [Pillow 13.0.0](https://github.com/advisories/GHSA-rr9w-vmjp-9cg9) still has no fixed release, and its maintainers name 13.1.0. sqlparse 0.6.1 is in [#37](https://github.com/sinamoghtaderfar/mallbyte/pull/37) and not on `main`. The gate also audits the npm lockfile since [#40](https://github.com/sinamoghtaderfar/mallbyte/pull/40), once for the runtime packages and once for the complete tree. Four later npm advisories are corrected: three of minimatch in [#95](https://github.com/sinamoghtaderfar/mallbyte/pull/95) (11.0.25) and one of js-yaml in [#98](https://github.com/sinamoghtaderfar/mallbyte/pull/98) (4.3.3). The combined lockfile has no finding. All of this waits for merge. The [security overview](../../docs/security/README.md#dependency-security) lists every advisory with its state.

**23 December 2026.** The backend pins [sqlparse 0.6.1](https://pypi.org/project/sqlparse/0.6.1/), the final upstream release. It fixes [GHSA-xmww-55xg-h3vc](https://github.com/advisories/GHSA-xmww-55xg-h3vc) in PHP snippet generation. Django 5.2.20 requires sqlparse 0.3.1 or later. No PHP generation path was found in the application. Track Django compatibility and any future advisories given the end of upstream maintenance. The strict production audit still flags [Pillow 13.0.0](https://github.com/advisories/GHSA-rr9w-vmjp-9cg9). Keep that remediation separate.

**15 December 2026.** The [backend pins](../requirements/base.txt) now specify Django 5.2.20 and DRF 3.18.3. The [frontend lockfile](../../frontend/package-lock.json) resolves the TypeScript ESLint parser to 8.76.0 and the nested `typescript-estree` minimatch dependency to 11.0.13. The earlier override is absent. These are resolved versions, not a new advisory scan. See [audit evidence](../../DOCUMENTATION_AUDIT_REPORT.md).

## Historical backend maintenance

The November 2026
remediation updates Django to 5.2.19, DRF to 3.18.3, PyJWT to 2.15.1,
SQLParse to 0.6.0, urllib3 to 2.8.0, Requests to 2.33.1, Pillow to 13.0.0
and Cryptography to 50.0.2. Rebuild web, worker and beat
images together after reviewing the dependency PR; do not update a running
production virtual environment in place.

Primary release references:

- https://docs.djangoproject.com/en/5.2/releases/5.2.19/
- https://github.com/psf/requests/blob/main/HISTORY.md
- https://pillow.readthedocs.io/en/stable/releasenotes/13.0.0.html
- https://www.django-rest-framework.org/community/release-notes/
- https://pyjwt.readthedocs.io/en/stable/changelog.html
- https://cryptography.io/en/latest/changelog/
- https://urllib3.readthedocs.io/en/stable/changelog.html

`requirements/security.txt` contains audit tooling, separate from runtime
images. The dependency-security workflow resolves and audits production
requirements on changes and weekly. An advisory-source/network failure must
remain visible; it is not a clean audit. Resolve findings or document a
reviewed, narrowly scoped exception rather than suppressing audit failures.

Run upload, authentication, schema and report regressions before promotion.
Package patching alone does not establish production readiness.

Validation for this revision: production-requirements pip-audit reports no known
vulnerabilities; pip check and migration drift checks pass. Four isolated
PostgreSQL groups executed 148 + 178 + 228 + 198 = 752 tests successfully.
The monolithic run exceeded the 55-second command budget, so it was split.
SQLite baseline has the same seven failures and three errors before and after
the first patch upgrades (PostgreSQL-only search, decimal formatting, and cache
reuse); PostgreSQL is the authoritative database for this project. Cross-branch
integration and full release CI still must pass before promotion.
