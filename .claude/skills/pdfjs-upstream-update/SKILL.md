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
  `<JIRA>_merge-mozilla-v<tag>-into-mc-master` in this repository, and to the MC
  site feature branch of phases 8 and 10 (after you ask).
- Ask the user before each of these actions, every time:
  push `master` or tags; upload to Artifactory; create a Confluence page;
  install a build into the user's MC site; push or edit any WebDriver test files
  or `tests.txt`; open a PR; merge a PR.
- The `trigger pipeline` label belongs to PRs in the MC site repository
  (`mastercontrol`). It is not used in the pdf.js repository. Never add it.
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
5. Find the last merged Mozilla tag. Use the git history, not a typed value:
   `git tag --merged mc-master --list "v[0-9]*" --sort=-version:refname`, then
   keep the first tag that matches `^v[0-9]+\.[0-9]+\.[0-9]+$` (this removes MC
   tags that end in `-mc`, and junk tags). Mozilla's history is in `mc-master`
   because each upstream merge is a merge commit, so each merged Mozilla tag is
   an ancestor of `mc-master`. Do not use `git describe` without `--exclude
   "*-mc"`. It returns the nearest tag, and that is an MC tag. Show the user the
   evidence: `git log --first-parent --merges -5 --oneline mc-master`. If the two
   disagree, stop and ask.
6. Run `node .claude/skills/pdfjs-upstream-update/scripts/verify-customizations.mjs`
   on the untouched `mc-master`. All sentinels must pass.
   **A failure does not always mean that the registry is out of date.** It can
   also mean that a customization was lost in an earlier merge. That is a defect
   in what MC ships. Investigate each failure:
   - Check the regex against the file. A formatter can wrap a line, and then a
     correct sentinel does not match.
   - Find when the text disappeared:
     `git log --oneline -S"<text>" -- <file>`. Read that commit.
   - Decide: the sentinel is wrong (fix the entry); Mozilla absorbed the change
     (mark the entry `Status: absorbed upstream`); or the customization was lost
     (tell the user before you continue, because it needs its own fix).

## Phase 2 - Release survey (user chooses the tag)

1. List the Mozilla tags newer than the last merged tag
   (`git tag --list "v[0-9]*" --sort=version:refname`, filtered by the pattern
   `^v[0-9]+\.[0-9]+\.[0-9]+$`, and only the tags after the last merged tag).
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
   (for example `QX-12345_merge-mozilla-v6.3.289-into-mc-master`).
2. `git merge v<tag>`.
3. Resolve conflicts one file at a time. For each file, find its entries in
   `customizations.md`. Keep the upstream change **and** the MC change.
   For `package-lock.json`, take upstream's file, then run
   `npm install --package-lock-only` for MC's added packages. Do not hand-edit.
4. Commit the merge with the message `<JIRA> Merge Mozilla v<tag> into mc-master`.
   Make separate commits for follow-up fixes, so the history is easy to read.
5. Ask the user, then push the branch and open the PR in the pdf.js repository
   (`MasterControlIncPublic/pdf.js`, not Mozilla's repository) as a **draft**.
   Title: `<JIRA> Merge Mozilla v<tag> into mc-master`. The PR will use a **merge
   commit** when it merges. Open it early, so that the team can see the work.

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
6. Push fixes to the feature branch only (the PR updates). Never push to another
   branch.

## How the testing and release stages work

1. **Local development.** The developer works on the feature branch and tests
   local builds in their own site (phases 5 to 7).
2. **Snapshot testing.** When the developer is comfortable, a snapshot build goes
   to Artifactory. A feature branch in the MC site repository pins the snapshot.
   The developer, the MC pipeline (PPR runs) and teammates all test with that MC
   branch (phase 8). An independent verifier fills out the Confluence test plan.
   The developer goes through the plan first, so that the verifier finds no
   surprises.
3. **Final integration.** After everyone has tested, reviewed and approved the
   pdf.js PR, the retro happens (phase 9). Then the PR merges, the release build
   is made and uploaded, the MC branch pins the release version, and the MC PR
   is approved and merged (phase 10).

## Rules for the MC site repository

These rules apply to every phase that touches the MC site repository. The site
can be an installed site. It usually has local changes that are not yours.
- Change only the file you edit. Leave all other modified files alone.
- Never run `git stash`, `git clean`, `git reset --hard`, `git checkout .`,
  or `git checkout -- <path>` for files that you did not change.
- Never use `git add -A`, `git add .` or `git commit -a`. Stage and commit by
  path: `git commit -m "..." -- gradle/dependencies.gradle`.
- Do not force a branch switch. If git refuses, stop and tell the user.
- If `gradle/dependencies.gradle` already has changes that you did not make,
  stop and ask.

## Phase 7 - Local testing (developer, in the user's site)

1. Find the user's master MC site folder. Check the user environment variable
   `MC_MASTER_SITE`. If it is not set, ask the user for the path (it is
   different for each person). Then ask if you may set `MC_MASTER_SITE` as a
   user environment variable for next time.
2. **Baseline.** Before you install anything, collect the browser console
   messages for a sample document in the viewer, with the site's current viewer
   (both the full viewer and the inline viewer). This is the baseline for step 4.
   See step 4 for how to collect them.
3. Ask if you may install the local build. Build with `npx gulp generic` (fast)
   or `npx gulp mc-build`. The target is `<site>/services/StaticContent/js/PDFjs/`.
   It must contain the `build` and `web` folders. Copy only those folders. Do not
   delete other site files. **Clear the browser cache** (or turn on "Disable
   cache" in the developer tools), or the browser keeps the old viewer. Check
   the build line in the console: `(PDF.js: <version> [<commit>, Mozilla <tag>])`.
4. **Console check (test plan case TC-16).** Open the same document and compare
   all errors and warnings with the baseline.
   - Decide about each **new** message with the user: fix an MC customization,
     update the registry or a page object, or accept it as a harmless upstream
     message. Past new errors pointed to changes that MC had to make.
   - Known existing message: see the "Known issue" in MC-RST-06 of the registry.
5. **Checks that Claude can run (optional, ask first).** Claude can drive a
   browser (the Playwright MCP browser, or a separate Chrome with remote
   debugging if the MCP browser is in use) to do the baseline and the console
   check, and the test plan cases that need no human eye: control visibility
   (TC-01, TC-02, TC-03, TC-09, TC-12, TC-13), Kangxi search (TC-14), and the
   console (TC-16). Rules for this step:
   - Use the test user and the sample document that the user names.
   - Go through the MC pages with the UI (menus, QuickNav, buttons). Do not open
     internal page addresses directly, and do not call page scripts.
   - Do not accept dialogs in a blanket way. Handle each dialog on purpose.
   - Report what Claude did and what it saw. Humans must still check the look
     and feel (TC-06, TC-06a, TC-07, TC-08), printing (TC-04, TC-05), form
     fields in Chromium (TC-10, TC-11) and the embedded find scroll (TC-15).
6. **Test plan.** The developer goes through the whole Confluence test plan once
   before any other person does. Ask the user if you should create the copy
   (page rules are in phase 8, step 6).
7. **WebDriver tests (smoke subset).** List the tests from `webdriver-contract.md`
   (the smoke subset, plus tests that touch changed features). Offer: (a) run the
   smoke subset locally with `webdriver_gizmo`; or (b) show the commands, and
   the user runs them against their site.
8. Fix problems with new commits on the feature branch. Record the results.

## Phase 8 - Snapshot build and team testing

1. Ask the user if the developer is ready for team testing.
2. On the feature branch, with a clean tree, run `npx gulp mc-build`. A branch
   other than `mc-master` gets a `-SNAPSHOT` zip: `mcPDFjs-<version>-SNAPSHOT.zip`.
3. **The user uploads the zip** to Artifactory by hand (the deploy tasks are
   broken now, QX-18361, so use the generic-artifactory-zip-uploader). Do not
   continue until the user confirms: "I uploaded `mcPDFjs-<version>.zip`". The
   location is `libs-snapshot-local/com/mastercontrol/mcPDFjs/<version>-SNAPSHOT/`.
   A pin to a missing artifact breaks the site build.
4. **MC feature branch (ask first for each step).** Use the master site from
   phase 7 and the rules above.
   - Read the site version from `mastercontrol.version` (for example `2027.2.0`).
     The release label is `Version<major>.<minor>` (`Version2027.2`). The base
     branch is `master`. A FedRAMP or release-branch update needs its own Jira
     story and branch. Ask the user if they want that.
   - Branch name: `<JIRA>_update-PDF.js_mozilla-v<tag>_Master_Version<major>.<minor>`
     (example: `QX-12345_update-PDF.js_mozilla-v6.5.438_Master_Version2027.2`).
     Check that the name is free (`git branch --list`, `git ls-remote --heads origin <name>`).
     If it exists, **stop and ask the user.** Another person may have started.
   - `git fetch origin`, then `git switch -c <name> origin/master`. If the site is
     on another branch with work in progress, ask first.
   - Edit only the `mcPDFjs` line in `gradle/dependencies.gradle`
     (`jsBundles(group: 'com.mastercontrol', name: 'mcPDFjs', version: '<v>', ext: 'zip')`).
     The version is the snapshot version, for example `6.5.<n>-SNAPSHOT`.
   - Commit only that file. Message: `<JIRA> update pdf.js with v<tag>`. Ask
     before you push.
   - Ask before you open the PR (base `master`). Title: `<JIRA> update pdf.js with v<tag>`.
     For provisional pull request runs (PPR), add `Test Only` and the tags that
     fit the changes (for example `#REQUIRES PUBLISHING, PDF PUBLISHING, COPIES,
     REQUIRES ACROBAT#`) to the title. Keep the body short: what changed, the
     artifact version, links to the pdf.js PR and the test plan page.
   - **WebDriver full run (optional, ask first).** Add the test IDs to
     `pipeline/TestSets/tests.txt` (`SuperTests.txt` can be empty) on the MC
     branch. Remind the user to remove them after the run.
   - **Never add the `trigger pipeline` label.** The user adds it in phase 10.
     A red `pr-head` check before that label is normal.
5. **Who tests.** Everyone uses the MC feature branch that pins the snapshot: the
   developer, the PPR runs and the teammates. Suggest to the user that a teammate
   who did not write the change is the **independent verifier**. The verifier
   fills out the test plan on Confluence. Say that the developer should finish
   the test plan first (phase 7, step 6). Do not assign people; the user does.
6. **Test plan page.** If the user agrees, create it:
   - The master page is "Test Plan: PDF Viewer Component" (page ID 969671714,
     space `PDFBombs`). Past copies are children of page 1295712382, with titles
     that end in "PDF.js update - Test Plan". Find the most recent copy and use
     its title pattern. Check that the parent is still the same.
   - Create a copy of the master page under that parent (ask if the parent
     changed). Use this story's key in the title. Clear the Result column.
   - Add a row for each registry entry whose `Test:` line has no test plan case
     (TC-xx) and no WebDriver test.
   - The Kangxi file `kangxi-search-test.pdf` is attached to the master page.
     Link to it, or attach it to the new page.
   - Do not change the master page without the user's request.
7. **Fixes during testing.** A fix is a new commit on the pdf.js feature branch.
   It needs a new snapshot (new version number): build, upload, change the pin,
   and ask the testers to repeat the affected cases.
8. Record the results (test plan page, WebDriver results). If a test fails,
   decide: viewer defect, page object change, or red flag (see the rules).

## Phase 9 - Retro (before the final approval)

Do this when the testing is complete, **before** the pdf.js PR gets its final
approval and merges. No commit may follow the merge unless something went wrong.

1. Update `customizations.md` (new, changed or absorbed entries, new tests).
2. Update `webdriver-contract.md` (new locators, smoke subset).
3. Add new items to `gotchas.md` (only items that will recur).
4. Update the test plan master page if the user agrees.
5. Update the README section "Maintaining our fork" if the process changed.
6. Ask the user: "Is there anything else we learned?" Add it.
7. Commit and push the feature branch. Tell the reviewers.

## Phase 10 - Final integration (ask first for each step)

1. Check with the user: the pdf.js PR has its approvals, all test results are
   recorded, and nobody still tests the snapshot.
2. **Merge the pdf.js PR with a merge commit (never a squash).** The user can do
   this in GitHub, or ask you to do it. Pull `mc-master` after the merge.
3. On `mc-master`, with a clean tree, run `npx gulp mc-build`. The zip is now a
   release build: `mcPDFjs-<version>.zip`.
4. **The user uploads the release zip** to Artifactory (same manual method).
   Location: `libs-release-local/com/mastercontrol/mcPDFjs/<version>/`. Do not
   continue until the user confirms.
5. Tag the build: run `npx gulp mc-tag` on `mc-master`. The tag is
   `v<version>-mc` and its message holds the Mozilla base. Ask the user before
   `npx gulp mc-tag --push` (or show the push command).
6. Ask the user if you may add a Jira comment on the story with the artifact
   version, the tag name and the Mozilla base tag.
7. **Update the MC feature branch** to the release version (same rules as phase
   8, step 4: edit and commit only the `mcPDFjs` line, ask before the push).
   Ask the teammates to review and approve the MC PR.
8. **The user adds the `trigger pipeline` label** to the MC PR. The pipeline then
   merges the PR. Never add it yourself. The work is done.
