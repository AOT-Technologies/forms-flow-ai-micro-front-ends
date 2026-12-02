# Dependabot runbook

Security first. A Dependabot security fix gets its own PR the moment an alert
has a fix and is merged before anything else. Patch bumps arrive every Monday
as one grouped PR that takes a single review pass. Minor and major bumps arrive
once a month as one batch PR per ecosystem, badged by the highest bump inside.

## Review tiers

| Badge in title | Label | What it is | Routine |
|---|---|---|---|
| `[🔒 SECURITY]` | `deps: security 🔒` | **One** grouped PR for Dependabot security updates (`security-fixes` group), opened as soon as a fix exists. | Priority over everything else. CI green → merge. |
| `[✅ PATCH-ONLY]` | `deps: patch ✅ one-pass review` | **One** grouped PR with every patch-level bump across all packages (`Bump the patch-only-safe group across N directories with M updates`). | CI green → lockfiles-only diff → merge. One pass. |
| `[🟡 MINOR]` or `[🔴 MAJOR]` | `deps: minor 🟡` or `deps: major 🔴 breaking-risk` | **One** monthly batch PR per ecosystem with every minor and major bump (`minor-and-major`, `docker-minor-and-major`), badged by its highest bump. | Per entry: release notes or migration guide, CI green, smoke-test. Not ready? `@dependabot ignore <dependency> major version` (or `minor`) drops it; the batch is recreated without it. |

Every Dependabot PR also gets a sticky comment: shields badge, metadata
(highest bump, group, directories, dependencies) and the tier checklist. It is
refreshed on every rebase; the PR body is left alone because PR-Agent rewrites it.

## Where things live

| File | Purpose |
|---|---|
| `.github/dependabot.yml` | Schedules, grouping, cooldown. Two blocks per ecosystem: weekly (security + patch) and monthly (minor + major). |
| `.github/workflows/dependabot-triage.yml` | Labels, title badges, sticky comment, opt-in auto-merge. |
| `CODEOWNERS` | Reviewer assignment. The old `reviewers:` key in `dependabot.yml` was removed by GitHub in May 2025. |

## First-time setup (once, by a repo admin)

1. Merge the two files to `develop` (the default branch). Then check
   **Insights → Dependency graph → Dependabot**: a "duplicate" config error
   means the monthly blocks were rejected (see Gotchas).
2. Actions → **Dependabot Triage** → **Run workflow**. This creates the four
   tier labels. Dependabot never creates custom labels itself.
3. Settings → Code security → confirm **Dependabot alerts** and
   **Dependabot security updates** are enabled. Leave **Grouped security
   updates** as is: the `security-fixes` group in the config overrides it.
4. Optional, for hands-off patch merging: Settings → General → **Allow
   auto-merge**; branch protection on `develop` with the CI suites as required
   checks; Actions variable `DEPENDABOT_AUTOMERGE_PATCH` = `true`. Until that
   variable exists, nothing merges on its own.

## Cadence

| What | When |
|---|---|
| Security fixes | The moment an alert with a fix is raised, any day. Schedule and cooldown do not apply. |
| Patch groups (npm, docker), GitHub Actions group | Monday, 09:00 IST. |
| Minor/major batches (npm, docker) | 1st of every month, 09:00 IST. |

Dependabot has one schedule per block, not per group, so each ecosystem has a
weekly block (security + patch) and a monthly block (minor + major). At most
three open Dependabot PRs for npm, two for docker, one for GitHub Actions.

To refresh on demand: **Insights → Dependency graph → Dependabot → Check for
updates** (per block). Config errors show on the same page.

## Cooldown (supply-chain guard)

A release is not proposed until it has been public for:

| Bump | Days |
|---|---|
| patch | 7 |
| minor | 14 |
| major | 30 |

Security updates ignore cooldown. Lower the numbers in `dependabot.yml` if a
needed fix is being held back.

## Policy-frozen dependencies

There is no dependency-name `ignore` list: every available update is surfaced
so nothing is missed. Some majors are still frozen by policy (see the Hard
Constraints in `CLAUDE.md`): `react`/`react-dom` and the single-spa mesh,
`webpack*`, the intentional `jest`/`eslint`/`i18next` drift between packages,
and the heavy shared-bundle libraries (`@aot-technologies/formio*`, `@mui/*`).

When one of those shows up in the `[🔴 MAJOR]` batch and is not planned, drop
it with `@dependabot ignore <dependency> major version`. Dependabot closes the
batch, remembers the condition per dependency and recreates the batch without
it on the next monthly run (or sooner via **Check for updates**);
`@dependabot unignore <dependency>` reverses it.

## Useful PR commands

Every Dependabot PR here is grouped, so the commands name the dependency:

```text
@dependabot rebase
@dependabot recreate
@dependabot ignore <dependency> minor version
@dependabot ignore <dependency> major version
@dependabot ignore <dependency>
@dependabot show <dependency> ignore conditions
@dependabot unignore <dependency>
```

`recreate` is the fix when a group PR has drifted after other merges.

## Gotchas

- **Two blocks per ecosystem.** Dependabot rejects two blocks for the same
  ecosystem and directories unless `target-branch` differs. The monthly blocks
  name the default branch (`develop`) explicitly; Dependabot accepts that, but it
  is undocumented. If Insights reports a duplicate error, delete the monthly
  blocks: patch and security keep working. Never add `target-branch` to the
  weekly blocks (a block with `target-branch` takes no part in security updates).
- **`ignore` by `update-types`** affects version updates only. A security fix
  that needs a minor or major bump still arrives in the security group.
- **Huge batch PRs.** `dependabot/fetch-metadata` fails on batches with 60+
  updates. The triage workflow then takes the group from the branch name and
  badges the batch `[🔴 MAJOR]`; the sticky comment says so.
- **Target branch / secrets / labels.** Security updates only use the
  default-branch config. Dependabot-triggered runs cannot read Actions secrets,
  so the triage workflow uses only `GITHUB_TOKEN`. Unknown labels in
  `dependabot.yml` are ignored; the triage workflow creates the tier labels.
- **Batch badge.** One major among ten minors makes the whole batch
  `[🔴 MAJOR]`; drop that entry and the recreated batch comes back `[🟡 MINOR]`.
