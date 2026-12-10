# ILMU 365 — Development Rules

These rules are mandatory for every code change, bug fix, UI adjustment, API change and production deployment in this repository.

## 1. Fix the source; never stack patches

- **Do not patch over a patch, then patch over that patch again.** Do not accumulate CSS overrides, duplicate handlers, repeated conditions, fallback branches or special cases just to hide a symptom.
- Reproduce the problem and trace it to its root cause before editing code.
- Identify the single source of truth and correct the original implementation, data flow, component, API contract or state transition that causes the problem.
- Prefer replacing or refactoring the faulty source block over appending another block at the end of a file.
- Remove obsolete, duplicated, conflicting or unreachable code introduced by previous fixes when it is safe to do so.
- Do not add !important, duplicate selectors, extra event listeners, retries, timeouts or reload workarounds as a substitute for understanding the cause. Use them only when technically justified and documented.
- If a clean source-level correction is not possible, explain the constraint and obtain agreement before introducing a temporary workaround. Mark the workaround, its reason and removal condition clearly.

## 2. Inspect before changing

- Read the relevant source files, call sites, data/API contracts, tests and existing project documentation before editing.
- Search for existing implementations and previous fixes so a new change does not duplicate them.
- Check the full execution path, including initial load, user interaction, error handling, mobile/desktop breakpoints and production configuration where relevant.
- Do not assume the visible symptom identifies the failing component. Verify the actual cause.

## 3. Keep one canonical implementation

- Maintain one authoritative implementation for each behavior, state transition, API contract and responsive layout rule.
- Avoid conflicting sources of truth between UI state, API responses, database records and cached data.
- Keep rendering and optional page decorations isolated: a non-critical component failure must not hide or corrupt primary content.
- Keep production and staging behavior/configuration explicit; do not silently make a test-only fix.

## 4. Tests must protect the root-cause fix

- Add or update a regression test that fails for the original bug and passes with the source-level correction.
- Run relevant automated tests, syntax checks and build/quality checks before merging.
- Test affected user flows, not only the edited function. Include mobile and desktop behavior when responsive UI is affected.
- Do not weaken, delete or rewrite a valid test merely to make CI green. If an old assertion describes obsolete behavior, update it to assert the new intended behavior and retain meaningful regression coverage.
- If a test cannot be run, state exactly what remains unverified.

## 5. Review changes before merge

- Review the final diff for duplicated rules, appended overrides, dead code, unrelated edits and accidental data/configuration changes.
- Confirm that the change fixes the original cause rather than only changing the symptom.
- Do not change production data, payment records, secrets, access controls or unrelated features as part of an unrelated bug fix.
- Use a focused branch and pull request. Do not bypass the repository's required checks.

## 6. Asset cache invalidation

- Whenever a deployed JavaScript or CSS source file changes, update its versioned asset URL in the HTML entry point in the same change.
- Use a new release/build identifier for the changed asset so browsers and CDNs cannot keep serving a stale copy under the old URL.
- Add or update a regression check for the asset reference when the change fixes a cache-sensitive production issue.
- Do not ask users to repeatedly refresh as a substitute for shipping a correctly versioned asset.

## 7. Deploy and verify honestly

- Merge and deploy only after the relevant checks pass.
- Verify the deployment/workflow result and, where possible, the actual production behavior.
- A successful commit or CI run is not proof that the live UI or user journey works.
- Clearly distinguish **code merged**, **deployment succeeded**, **production behavior tested**, and **not yet verified**. Never claim completion without evidence.

## 8. Non-negotiable working principle

> **Trace the root cause. Fix the original source. Remove the obsolete patch. Add a regression test. Verify the result.**
>
> A quick visual workaround is not an acceptable substitute for a correct source-level fix.
