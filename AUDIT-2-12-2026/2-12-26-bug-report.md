# Bug hunt: forms-flow-ai-micro-front-ends (commit 34b3cff) — incomplete run

## Status: no bug was proven by an independent prover
The workflow run hit its 30-minute time limit while still in phase 1 ("Read the code").
- Readers for slices 1–20 finished. Readers for slices 21–41 were cut off by the time limit, so those slices were not read.
- Phases 2–4 (second look, picking candidates, proving them) never started.

The three items below were checked by the coordinating agent alone. They were not checked by an independent prover. Treat them as likely bugs, not proven ones.

## Checked by the coordinator alone

### 1. Medium: "Return to login" crashes with a ReferenceError
- **Where:** `forms-flow-admin/src/components/AccessDenied/index.js:14`, `handleLogout`
- **Input:** a user who has no admin roles clicks "Return to login" on the access-denied page.
- **Expected:** the user is logged out.
- **Actual:** `kcServiceInstance` is not imported or defined anywhere in forms-flow-admin. Clicking throws a ReferenceError and nothing happens.
- **How it was checked:** a grep over forms-flow-admin found only this one use of `kcServiceInstance`, with no import and no ProvidePlugin.
- **Fix:** import the Keycloak service instance the way the other packages do (for example from `@formsflow/service`).

### 2. Medium: the role search crashes on regex characters
- **Where:** `forms-flow-admin/src/components/roles/roles.tsx:110`, `filterList`
- **Input:** a search term of `(`, `*` or `c++`.
- **Expected:** a literal substring match.
- **Actual:** only `\` and `[` are escaped before the term goes to `String.search`. Other regex characters throw "Invalid regular expression", and a term like `a.b` matches the wrong roles.
- **Test:** `/tmp/hunt/me/t.js` prints `throws Invalid regular expression: /(/: Unterminated group`.
- **Fix:** use `role.name.toLowerCase().includes(filterTerm.toLowerCase())`.

### 3. Low: `removeTenantKey` fails for tenant keys with uppercase letters
- **Where:** `forms-flow-admin/src/utils/utils.js:42-51`
- **Input:** `removeTenantKey('ABC-role', 'ABC')`
- **Expected:** `'role'`
- **Actual:** `'ABC-role'`. The code matches using the original case but then replaces using the lowercased key.
- **Test:** `/tmp/hunt/me/t.js`
- **Fix:** `value.replace(tenantKeyCheck[0], "")`.

## Unchecked suspicions from the readers (confidence 3 or higher)
- dashboard.tsx:81: on a save error the spinner never clears (4)
- roles/index.tsx:21: after a failed refetch, loading and invalidated stay true forever (4)
- CustomUrl.tsx:146: the fallback copy never copies but still shows "copied" (4)
- CustomUrl.tsx:296: a missing `infoText` crashes CustomInfo (`content.split`) (4)
- DateFilter.tsx:104: a date-only ISO string shows the previous day west of UTC (4)
- FilterableDropdown.tsx:196: `defaultValue` can override `value` in the selected option (4)
- ImportModal.tsx:157: after reopening, the "Skip" state is lost, so Import sends undefined (4)
- ResizableTable.tsx:79: a second resize starts from the original width (4)
- SortableHeadder.tsx:27: reads `currentSort[key]` instead of `currentSort.sortColumns[key]` (4; the component is not used inside this repo)
- SubmissionHistoryWithViewButton.tsx:144: `timelineRef` is never attached, so the timeline is never resized (4)
- Confidence 3:
  - users/index.tsx:108 and :42: page size or paging drops the active filter and search
  - roles.tsx:449 and :376: stale users page
  - admin/index.tsx:139: page access checks ignore the `/tenant/<id>` prefix (possible permission bypass)
  - users service:35: the query string is not encoded
  - AiPermissionsSection:14: an invalid length setting gives NaN
  - permissionTree:61: unchecking a category removes dependencies other permissions still need
  - plans:83: blank page on error
  - AutoVariableSelection:238: stale `onChange`, called twice
  - BpmnDiagramView:53: highlight added before the import finishes
  - CustomUrl:97: slug not re-synced
  - DateFilter:106 and :114: timezone and NaN dates
  - ErrorModal:12: `messageSecondary` is never rendered
  - FileUploadPanel:113: the validate request runs again
  - FormBuilderModal:137: optional setters are called without a check
  - InputDropdown:277: no match shows every option
  - ProgressBar:73: error and warning colours swapped
  - ReusableStandardModal:50: `onClick` runs twice
  - Search.tsx:57: clear searches with the old text
  - SelectDropdown:222: `searchable` does not filter
  - SelectWithCustomValue:197 and :258: 0 treated as empty, custom mode stuck on
  - TableFooter:70 and :64: pager hidden when the total is 5 or fewer, "1 to 0 of 0"
- Confidence 2 or lower: about 40 more, all unchecked.

## Not read
Slices 21–41 were not read. That is roughly 27,000 lines, covering:
- Most of forms-flow-components: the remaining stories, SvgImages, hooks
- All of forms-flow-integration, forms-flow-nav, forms-flow-review, forms-flow-service and forms-flow-submissions

Some readers also did not read every file in their slice:
- Slice 7: the storybook config, formsflow-admin.tsx, root.component.tsx and checklist
- Slice 19: most of the stories
- Slice 6: the last 50 lines of users.tsx
- Slice 12: most of FilterSortAction.tsx
- Slice 16: the tail of SelectDropdown.tsx
