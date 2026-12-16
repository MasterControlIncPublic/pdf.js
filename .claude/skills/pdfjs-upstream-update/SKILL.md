---
name: pdfjs-upstream-update
description: Merge a Mozilla pdf.js release into MasterControl's mc-master fork while keeping every MC customization, then test, record and release the new mcPDFjs build. Use when the user says they are updating or upgrading pdf.js, merging Mozilla's pdf.js release, or working on a "3P Update - PDF.js" Jira story.
---

# Update the pdf.js fork from a Mozilla release

Start the skill with the slash command `/pdfjs-upstream-update QX-XXXXX` (the Jira key is
the argument). You can also say: "I'm working on QX-XXXXX. It is the pdf.js
update. Get started."

Write all new documentation in ASD-STE100 Simplified Technical English.

## Files in this skill

| File | Use |
| --- | --- |
| `customizations.md` | The registry of MC changes. Each entry has a sentinel and a test. |
| `webdriver-contract.md` | How to check the WebDriver tests and the red-flag rules. Smoke subset. |
| `gotchas.md` | Past problems and how to avoid them. |
| `scripts/verify-customizations.mjs` | Checks sentinels, coverage against upstream, and WebDriver page objects. Run from the repo root. |

Read all three documents before phase 1.

## Rules

- Work in the pdf.js repo (`mc-master` is the release branch).
- You may commit and push **only** to the feature branch
  `<JIRA>_merge-mozilla-v<tag>-into-mc-master`.
- Ask the user before each of these actions, every time:
  push `master` or tags; upload to Artifactory; create a Confluence page;
  install a build into the user's MC site; push or edit any WebDriver test files
  or `tests.txt`; open a PR.
- `master` must stay an exact copy of Mozilla's `master`. Never commit MC work to it.
- Use a merge commit for the upstream merge. Never squash it.
- The tasks `gulp mc-deploy-snapshot` and `mc-deploy-release` are the preferred
  way to deploy, but they are broken now (QX-18361). Until they work, use the
  manual upload with the generic-artifactory-zip-uploader. If the README says
  that the tasks work again, use them (ask the user first).
- Do not use `git reset --hard` on an MC site folder. Do not use git worktrees.
- If a step fails in a way that the documents do not cover, stop and ask.
- Put every question to the user in one numbered list at the end of your message.

## Phase 1 - Preflight

1. Get the Jira key from the user. Read the story. Note its parent epic.
   (If the Atlassian MCP fails with 403, use the Jira REST API with the user's
   `ATLASSIAN_*` token variables.)
2. Run `git status`. The tree must be clean. Ignore `.idea/`.
3. Check the remotes: `origin` is MC's fork, `upstream` is
   `git@github.com:mozilla/pdf.js.git`. Add `upstream` if it is missing.
4. Run `git fetch upstream --tags`.
5. Find the last merged Mozilla tag:
   `git describe --tags --match "v[0-9]*" --abbrev=0 mc-master`.
   Ignore tags that do not match `^v[0-9]+\.[0-9]+\.[0-9]+$`.
6. Run `node .claude/skills/pdfjs-upstream-update/scripts/verify-customizations.mjs`
   on the untouched `mc-master`. All sentinels must pass. If one fails now, fix
   the registry first (it is out of date).

## Phase 2 - Release survey (user chooses the tag)

1. List the Mozilla tags newer than the last merged tag
   (`git tag --list "v*" --sort=version:refname`, filtered by the pattern).
2. For each release, read the GitHub release notes
   (`gh release view <tag> --repo mozilla/pdf.js`, or the Tavily tools).
3. Compare each release with `customizations.md` and `webdriver-contract.md`.
   For each release, look at the upstream diff of the files that MC changed:
   `git diff <last-tag> <tag> --stat -- <MC files>`.
4. Flag these risks and say which release introduces them:
   - Changes to files in the registry (conflict likely).
   - Changes to the viewer DOM in the WebDriver contract.
   - Removed or changed features that an FRS requirement needs
     (see the red-flag rules in `webdriver-contract.md`).
   - Build tool, Node version, dependency or CI workflow changes.
   - Changes to find, print, download, annotation, views manager, or l10n.
5. Present a short table: tag, date, risks. Recommend the **latest** release
   unless a risk makes it unsafe. Ask the user which tag to use.

## Phase 3 - Capability check (red-flag check)

Read `webdriver-contract.md` first. The FRS documents are optional.

1. Find the tests that use the viewer (search method in `webdriver-contract.md`).
   The master MC site is needed. Ask for its path now (see phase 7, step 1).
2. List the viewer actions that these tests perform.
3. If the user can give the current FRS PDFs, extract the text and add the
   requirements about the viewer. If not, say that the FRS check is skipped and
   use the tests alone. Do not stop the work for this.
4. For each action or requirement, decide if the chosen release keeps the
   capability (release notes plus `git diff <last-tag> <tag> -- web/viewer.html`).
5. If a capability is removed or changed, **stop and report a red flag**.
   The user decides to address it or to stop.

## Phase 4 - Sync master (ask first)

1. `git switch master`, then `git merge --ff-only upstream/master`.
   If this cannot fast-forward, stop. `master` has an MC commit that must not be there.
2. Ask the user to confirm. Then run `git push --tags origin master`.
3. Check: `git diff upstream/master master` is empty.

## Phase 5 - Merge

0. Check that the branch name is free: `git branch --list <name>` and
   `git ls-remote --heads origin <name>`. If the name exists, **stop and ask the
   user.** Another person may have started the same update.
1. `git switch -c <JIRA>_merge-mozilla-v<tag>-into-mc-master mc-master`
   (the last one was `QX-33029-merge-mozilla-v6.3.289-into-mc-master`).
2. `git merge v<tag>`.
3. Resolve conflicts one file at a time. For each file, find its entries in
   `customizations.md`. Keep the upstream change **and** the MC change.
   For `package-lock.json`, take upstream's file, then run
   `npm install --package-lock-only` for MC's added packages. Do not hand-edit.
4. Commit the merge with the message `<JIRA> Merge Mozilla v<tag> into mc-master`.
   Make separate commits for follow-up fixes, so the history is easy to read.

## Phase 6 - Verify the code

1. Run `node .claude/skills/pdfjs-upstream-update/scripts/verify-customizations.mjs --coverage v<tag>`.
   - A sentinel failure means a customization is lost or absorbed. Restore it,
     or update the entry.
   - "No registry entry names it" means an unregistered customization. Add an entry.
   - "None of its files differ" means Mozilla probably absorbed the change.
     Check, then mark the entry `Status: absorbed upstream`. Keep a behavior test.
2. Review the diff hunk by hunk: `git diff v<tag> -- <file>` for each
   remaining file. The script works per file only. Every hunk must trace to a
   registry entry. If a hunk has no entry, add one. If an entry has no hunk,
   it is stale. Also read the README for claims that the registry does not have.
3. Check the cross-file dependencies in `customizations.md`
   (IDs in `viewer.html` against `viewer.js`).
4. Run the WebDriver contract checks (`webdriver-contract.md`, "Checks to run
   after the merge"). If a locator changed and the capability still exists, tell
   the user which page object line to update (do not edit it without asking).
   If a capability is gone, report a red flag.
5. Run `npx gulp lint`, `npx gulp unittest --headless` (add `--noFirefox` if
   Firefox fails), `npx gulp generic`, and `npx gulp mc-build`.
6. Push the feature branch. Ask the user before you open a PR.

## Phase 7 - Install in the MC site and test

1. Find the user's master MC site folder. Check the user environment variable
   `MC_MASTER_SITE`. If it is not set, ask the user for the path (it is
   different for each person, for example `C:\mc\sites\40000`). Then ask if
   you may set `MC_MASTER_SITE` as a user environment variable for next time.
2. **Baseline console.** Before you install, ask the user to open a document in
   the viewer in the site (the old version) with the browser console open, and
   to save the console messages. This is the baseline for step 5.
3. Ask if you may install the new build into the site. The target is
   `<site>/services/StaticContent/js/PDFjs/`. It must contain the `build` and
   `web` folders. Unzip the `mc-build` zip there. Do not delete other site files.
   Do not use `git reset --hard` in the site folder.
4. **Test plan page.** Ask the user if you should create the test plan. If yes:
   - Find the most recent page whose title matches
     `<JIRA> - <year> Q<n> PDF.js update - Test Plan`.
     Last known: "QX-33029 - 2026 Q4 PDF.js update - Test Plan" (page ID 3152117798,
     parent page 1295712382, space `PDFBombs`).
     The master page is "Test Plan: PDF Viewer Component" (page ID 969671714).
   - Create a copy under the same parent (ask if the parent changed). Use this
     story's key and the Mozilla version in the title. Clear the Result column.
   - Add a row for each registry entry whose `Test:` line has no test plan case
     (TC-xx) and no WebDriver test.
   - The Kangxi file `kangxi-search-test.pdf` is attached to the master page.
     Attach it to the new page too, or link to the master page attachment.
   - Walk through the cases with the user. Record PASS or FAIL for each case.
   Do not change the master page without the user's request.
5. **Console check (test plan case TC-16).** After the install, open the same
   document in the viewer inside MC (the full viewer and the inline viewer) with
   the browser console open.
   - Check the build line: `(PDF.js: <version> [<commit>, Mozilla <tag>])`. It
     must show the new build.
   - Compare all errors and warnings with the baseline from step 2.
   - Decide about each **new** message with the user: fix an MC customization,
     update the registry or a page object, or accept it as a harmless upstream
     message. Past new errors pointed to changes that MC had to make, so do not
     skip this check.
   - Known existing message: the CSP inline-handler error (see MC-RST-06 in the
     registry).
6. **WebDriver tests.** List the tests from `webdriver-contract.md` (smoke subset
   plus any extra tests that touch changed features). Offer these choices:
   - (a) Run the smoke subset locally with `webdriver_gizmo`.
   - (b) Show the commands, and the user runs them against their site.
   - (c) Add the test IDs to `pipeline/TestSets/tests.txt` (`SuperTests.txt` can
     be empty), and open an MC PR to run the full applicable set.
     The PR title must include "Test Only" and the correct tags, for example
     `#REQUIRES PUBLISHING, PDF PUBLISHING, COPIES, REQUIRES ACROBAT#`.
     Remind the user to remove the test list after the run.
   The user can choose more than one.
7. Record the results (test plan page, WebDriver results). If a test fails,
   decide: viewer defect, page object change, or red flag (see the rules).

## Phase 8 - Retro (before the final PR)

Do this **before** the PR is final and before the new artifact is released.
No commits may follow it.

1. Update `customizations.md` (new, changed or absorbed entries, new tests).
2. Update `webdriver-contract.md` (new locators, FRS table, smoke subset).
3. Add new items to `gotchas.md`.
4. Update the test plan master page if the user agrees.
5. Update the README section "Maintaining our fork" if the process changed.
6. Ask the user: "Is there anything else we learned?" Add it.
7. Commit and push the feature branch.

## Phase 9 - PR and release (ask first for each step)

1. Open the PR in `MasterControlIncPublic/pdf.js` (not Mozilla's repo).
   Title: `<JIRA> Merge Mozilla v<tag> into mc-master`. Use a **merge commit**
   when it merges. The user must add the "trigger pipeline" label.
2. After the PR merges, build from `mc-master` (`gulp mc-build`) on a clean tree.
3. The user uploads the zip with the generic-artifactory-zip-uploader.
4. Tag the build: run `npx gulp mc-tag` on `mc-master`. The tag is
   `v<version>-mc` and its message holds the Mozilla base. Ask the user before
   `npx gulp mc-tag --push` (or show the push command).
5. Ask the user if you may add a Jira comment on the story with the artifact
   version, the tag name and the Mozilla base tag. The merge PR title already has
   the Mozilla version.
6. Go to phase 10 (adopt the new version in the MC site).

## Phase 10 - Adopt the new version in the MC site (optional, ask first)

Ask the user if you should do this. Use the master MC site that the user gave in
phase 7. Do not ask for the path again.

**Rules for the site repository.** The site can be an installed site. It
usually has local changes that are not yours (for example `cacerts`).
- Change only the file you edit. Leave all other modified files alone.
- Never run `git stash`, `git clean`, `git reset --hard`, `git checkout .`,
  or `git checkout -- <path>` for files that you did not change.
- Never use `git add -A`, `git add .` or `git commit -a`. Stage and commit by
  path: `git commit -m "..." -- gradle/dependencies.gradle`.
- Do not force a branch switch. If git refuses, stop and tell the user.
- If `gradle/dependencies.gradle` already has changes that you did not make,
  stop and ask.

**Steps.**
1. Read the site version from `mastercontrol.version` (for example `2027.2.0`).
   The release label is `Version<major>.<minor>` (`Version2027.2`). The base
   branch is `master`. A FedRAMP or release-branch update needs its own Jira
   story and branch. Ask the user if they want that.
2. Branch name: `<JIRA>_update-PDF.js_mozilla-v<tag>_Master_Version<major>.<minor>`.
   Example: `QX-37066_update-PDF.js_mozilla-v6.5.438_Master_Version2027.2`.
   Check that the name is free (`git branch --list`, `git ls-remote --heads origin <name>`).
   If it exists, **stop and ask the user.** Another person may have started.
3. Fetch, then create the branch from `origin/master`:
   `git fetch origin` and `git switch -c <name> origin/master`. If the site is
   on another branch with work in progress, ask first.
4. **Confirm the artifact is uploaded. Do not edit or commit before the user
   says yes.** The deploy tasks are broken now (QX-18361), so the user uploads
   the zip by hand with the generic-artifactory-zip-uploader. Ask this question:
   "Did you upload `mcPDFjs-<version>.zip` to Artifactory?" Say which version
   the pin will use. The location is
   `libs-snapshot-local/com/mastercontrol/mcPDFjs/<version>-SNAPSHOT/` for a
   snapshot, or `libs-release-local/com/mastercontrol/mcPDFjs/<version>/` for a
   release. If the answer is no or unsure, stop this phase and tell the user
   what is left to do. A pin to a missing artifact breaks the site build.
5. Edit only the `mcPDFjs` line in `gradle/dependencies.gradle`
   (`jsBundles(group: 'com.mastercontrol', name: 'mcPDFjs', version: '<v>', ext: 'zip')`).
   Use the artifact version from the build, for example `6.5.<n>-SNAPSHOT` for a
   test build, or the release version after the release.
6. Commit only that file. Message: `<JIRA> update pdf.js with v<tag>`.
   Ask before `git push -u origin <name>`.
7. Ask before you open the PR (base `master`, in the repository of the site's
   `origin`). Title: `<JIRA> update pdf.js with v<tag>`. For a provisional
   pull request run (PPR), add `Test Only` and the tags from phase 7 option (c)
   to the title. Keep the body short: what changed, the artifact version, and
   links to the pdf.js PR and the test plan page.
8. **Never add the `trigger pipeline` label.** The user adds it to say that the
   PR is ready to merge, and the pipeline then merges the PR. A red `pr-head`
   check before that label is normal. Do not report it as a defect.
9. If you used a SNAPSHOT version, remind the user to change the pin to the
   release version after the pdf.js release.
