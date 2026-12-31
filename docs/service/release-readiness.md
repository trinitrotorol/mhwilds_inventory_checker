# Release readiness

See [IC-002 through IC-012](ic-002-012.md) for the local validation record,
catalog revision, search results and parent release checklist.

The local checker branch passed `./scripts/npmw run verify` on 2026-12-31 UTC,
with 176 tests across 21 isolated files, lint, type checking and a production
build. Both the default and alternate base paths passed the build checks.
The local production build shared a loopback origin with the published
simulator from parent `a23240c4cdd0a6dd23d06d279f082c4e01127185`.
The same required skill returned 20 candidates with three jewels, none
with two, and 20 again when ownership restrictions were disabled.
Returning to three and enabling restrictions restored all 20 results.
Both automatic engine selection and explicit browser computation gave these
results. The two tools aligned at the catalog summary and input form in
Japanese at 375px and 1280px. The checker retained all three inventory totals
while the filters were open at 21 widths from 320px to 1440px in both languages.
The checker defaults to 20 rows per page. Selecting all rows still exposes the
entire catalog, and paging does not limit inventory exports or simulator input.

The deployed simulator still uses checker `4a4fe98fcb867be2e7db01e0a853699a5c5d1c67`.
The parent maintainer must pin the accepted checker SHA and run the combined
build and browser smoke checks before release. This branch has not been deployed.

## Earlier service-wide baseline

Checker implementation is ready for integrated release verification. Publication
is tracked in the parent repository's docs/service/ because only its fixed child
gitlink and combined build can publish this service. Remote compute is disabled.

| Check | Result |
| --- | --- |
| Parent make test / lint / data-check | lint and data-check PASS; full regression rerun in progress |
| Checker verify | 9 files / 80 tests PASS; lint, TypeScript and production build PASS |
| Integrated browser-only / owned flow | NOT_RUN |
| Independent review | domain/schema/source provenance and integration reviewed; fixes have regression tests |
| Clean tracked build and fixed child SHA | NOT_RUN |
| Cloud account and no-additional-cost verification | Workers Free current plan confirmed; remote disabled |
| Production / preview deployment | NOT_RUN |
| Public URL live smoke | NOT_RUN |

Do not treat documentation, implementation or an older green CI run as deployment
verification. Update this document with exact SHAs and observed evidence.

Earlier local tests used VITEST_REUSE_ENV=1 because isolated jsdom workers on
the Windows-mounted WSL filesystem exceeded Vitest's startup timeout. The current
full validation above used the default isolated workers, as does CI.
The final integrated release evidence is maintained in the parent repository.
