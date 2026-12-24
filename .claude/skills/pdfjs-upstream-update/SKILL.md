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
| `MC-CUSTOMIZATIONS.md` (repo root) | The registry of MC changes. Each entry has a sentinel and a test. |
| `webdriver-contract.md` | How to check the automated browser tests and the red-flag rules. |
| `gotchas.md` | Past problems and how to avoid them. |
| `scripts/verify-customizations.mjs` | Checks sentinels, coverage against upstream, and WebDriver page objects. Run from the repo root. |

Read these documents before phase 1.

## Internal guide (MasterControl only)

Details that are only for MasterControl are **not** in this public repository.
They are in the internal guide, in the MC site repository:
`<MC site>/docs/pdfjs-update.md`
(the script reads the data block inside the same file). It covers the test plan page,
the automated tests and the requirements, the Artifactory upload, the MC site
branch and PR rules, and the Jira fallback. Phase 1 finds the guide. If the
guide is not there, tell the user which steps need it (phases 7 to 10), and
ask the user for the details.

## Rules

- Work in the pdf.js repo (`mc-master` is the release branch).
- You may commit and push **only** to the two feature branches of this update in
  this repository (the merge branch `<JIRA>_merge-mozilla-v<tag>-into-mc-master`
  and the fix branch `<JIRA>_merge-mozilla-v<tag>-post-merge-mc-fixes`, see phase 5), and to
  the MC site feature branch of phases 8 and 10 (after you ask).
- **Two branches, two PRs.** The merge branch holds only Mozilla's merge commit.
  Every MC change after it (restoring or adjusting customizations, fixes,
  registry, tests, docs) goes on the fix branch. Never add other commits to the
  merge branch.
- Ask the user before each of these actions, every time:
  push `master` or tags; upload to Artifactory; create a wiki page;
  install a build into the user's MC site; push or edit any WebDriver test files
  or the pipeline test list; open a PR; merge a PR.
- PR labels and title flags of the MC site repository are in the internal guide.
  Never add the label that merges a PR. The user does that.
- `master` must stay an exact copy of Mozilla's `master`. Never commit MC work to it.
- Use a merge commit for the merge branch PR. Never squash it. Squash the fix
  branch PR into the merge branch.
- Use `gulp mc-deploy-snapshot` and `mc-deploy-release` to deploy. Ask the user
  before running either, every time — they upload to a shared Artifactory
  repository.
- Do not use `git reset --hard` on an MC site folder. Do not use git worktrees.
- If a step fails in a way that the documents do not cover, stop and ask.
- Put every question to the user in one numbered list at the end of your message.

## Phase 1 - Preflight

1. Get the Jira key from the user. Read the story. Note its parent epic.
   (If the Atlassian MCP fails, use the Jira REST API. The internal guide says how.)
2. Run `git status`. The tree must be clean. Ignore `.idea/`.
3. Check the remotes: `origin` is MC's fork, `upstream` is
   `git@github.com:mozilla/pdf.js.git`. Add `upstream` if it is missing.
   **Check the GitHub access.** This repository is in a different GitHub
   organization from the other MC repositories. The user needs a second GitHub
   account and an SSH host alias (README, "Access to this repository"). Run
   `node .claude/skills/pdfjs-upstream-update/scripts/check-github-access.mjs`.
   - If the result is `NOT READY`, stop. Explain the failed item in plain words
     and guide the user step by step through the README section. You cannot read
     or change `~/.ssh`, and you must not ask for or print a private key. Show the
     user the exact SSH config block and the commands, and let the user make the
     change (the user can run a command in this session with the `!` prefix).
     Run the script again after each fix.
   - Warnings do not stop the work. Say what they mean.
   - **`gh` for this repository.** The managed account cannot create or merge pull
     requests here. If `PDFJS_GH_CONFIG_DIR` is set and the script shows that the
     separate `gh` profile is logged in, run every `gh` command for this
     repository as `GH_CONFIG_DIR="$PDFJS_GH_CONFIG_DIR" gh ...` (create and merge
     PRs, read PR status). Never use the default `gh` login for it. If the profile
     is missing or not logged in, offer the setup (README, "Pull requests"): the
     user runs the one-time login command in a normal terminal window (it asks
     for the Enter key, so it does not work with the `!` prefix). `--hostname` is
     `github.com`, not the SSH alias. **Stress these two points:** (1) the command
     opens the user's default browser, which is probably signed in to the
     enterprise (managed) account. The user must not authorize there. The user
     opens `https://github.com/login/device` in a browser or profile that is
     signed in to the second account, enters the code, and checks the account name
     before approving. (2) After the login and after setting `PDFJS_GH_CONFIG_DIR`
     (full path), the user must restart Claude Code, or this session does not see
     the variable. If the user does not want it, give the
     compare link, the title and the body to paste in a browser that is signed in
     to the second account. Do not try other ways to open the PR.
   - Never ask for or print a token, and never read the credential files of `gh`
     or SSH.
   - Re-run the script at the start of every run. A setup that worked before can
     break (a removed key, a replaced SSH config).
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

7. **Find the target MC site, confirm it with the user, and read the internal
   guide.** The target site is the MC site checkout for the branch that this
   update goes to: `master`, or a release branch if the update is for a released
   version. Ask the user which branch it is (the default is `master`).
   - Get the site path from the user environment variable `MC_SITE_PATH`. If it is
     not set, ask the user for the path (it is different for each person).
   - **Confirm the site on every run, even when `MC_SITE_PATH` is set.** The
     variable is only a default, and it can point to the wrong site. Show the
     user what you found and ask if it is the right site for this run:
     - the path;
     - the current branch (`git -C <path> branch --show-current`);
     - the version in `<path>/mastercontrol.version`;
     - the target branch for the update.
   - **Check that the site fits the target branch.** Run `git -C <path> fetch origin`
     (read only). Compare `mastercontrol.version` in the working tree with
     `git -C <path> show origin/<target branch>:mastercontrol.version`. If they
     differ, or if the site is on a branch that is neither the target branch nor
     the user's own branch for this story, **stop and ask**. Do not continue with
     a site that the user has not confirmed.
   - After the user confirms, ask if you may set `MC_SITE_PATH` as a user
     environment variable for next time. The confirmation is still needed on each
     run.
   - Read `<site>/docs/pdfjs-update.md`. If the file is not on
     disk, ask the user for help.

## Phase 2 - Release survey (user chooses the tag)

1. List the Mozilla tags newer than the last merged tag
   (`git tag --list "v[0-9]*" --sort=version:refname`, filtered by the pattern
   `^v[0-9]+\.[0-9]+\.[0-9]+$`, and only the tags after the last merged tag).
2. For each release, read the GitHub release notes
   (`gh release view <tag> --repo mozilla/pdf.js`, or the Tavily tools).
3. Compare each release with `MC-CUSTOMIZATIONS.md` and `webdriver-contract.md`.
   For each release, look at the upstream diff of the files that MC changed:
   `git diff <last-tag> <tag> --stat -- <MC files>`.
4. Flag these risks and say which release introduces them:
   - Changes to files in the registry (conflict likely).
   - Changes to the viewer DOM in the WebDriver contract.
   - Removed or changed features that a product requirement needs
     (see the red-flag rules in `webdriver-contract.md`).
   - Build tool, Node version, dependency or CI workflow changes.
   - Changes to find, print, download, annotation, views manager, or l10n.
5. Present a short table: tag, date, risks. Recommend the **latest** release
   unless a risk makes it unsafe. Ask the user which tag to use.

## Phase 3 - Capability check (red-flag check)

Read `webdriver-contract.md` first. The product requirements documents are optional.

1. Find the tests that use the viewer (search method in `webdriver-contract.md`
   and the internal guide). The target MC site from phase 1 is needed.
2. List the viewer actions that these tests perform.
3. If the user can give the current requirements documents, extract the text and add the
   requirements about the viewer. If not, say that the requirements check is skipped and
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
   `MC-CUSTOMIZATIONS.md`. Keep the upstream change **and** the MC change.
   For `package-lock.json`, take upstream's file, then run
   `npm install --package-lock-only` for MC's added packages. Do not hand-edit.
4. Commit the merge with the message `<JIRA> Merge Mozilla v<tag> into mc-master`.
   This merge commit holds Mozilla's changes and only the conflict resolutions
   that the merge needs. Add no other commit to this branch.
5. Ask the user, then push the merge branch and open **PR A** in the pdf.js
   repository (`MasterControlIncPublic/pdf.js`, not Mozilla's repository) as a
   **draft**. Base: `mc-master`. Title: `<JIRA> Merge Mozilla v<tag> into mc-master`.
   PR A merges with a **merge commit**. Open it early, so that the team can see
   the work.
6. Create the **fix branch** from the merge branch:
   `git switch -c <JIRA>_merge-mozilla-v<tag>-post-merge-mc-fixes`. Check first that the name
   is free (same rule as step 0). Ask the user, then push it and open **PR B** as a
   **draft**. Base: the **merge branch** (not `mc-master`). Title:
   `<JIRA> merge mozilla v<tag> post merge mc fixes` (the branch name with spaces). PR B merges with a **squash** into the
   merge branch. Reviewers read PR B for the MC-specific changes. PR A mostly
   shows Mozilla's own changes. From now on, all work in phases 6 to 9 goes on the
   fix branch (many commits are fine).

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
3. Check the cross-file dependencies in `MC-CUSTOMIZATIONS.md`
   (IDs in `viewer.html` against `viewer.js`).
4. Run the early static WebDriver checks (`webdriver-contract.md`, "Early static
   checks"). They are warnings only, and they do not prove that the tests pass.
   If a locator changed and the capability still exists, tell the user which
   page object line to update (do not edit it without asking). If a capability
   is gone, report a red flag. The checks inside MC happen in phase 7.
5. Run `npx gulp lint`, `npx gulp unittest --headless` (add `--noFirefox` if
   Firefox fails), `npx gulp generic`, and `npx gulp mc-build`.
6. Run the verifier script again with no options. It also checks that the public
   MC documentation has no internal details (a CI job runs the same check). Push
   fixes to the fix branch only (PR B updates). Never push a fix to the merge
   branch.

## How the testing and release stages work

1. **Local development.** The developer works on the fix branch and tests local
   builds in their own site (phases 5 to 7).
2. **Snapshot testing.** When the developer is comfortable, a snapshot build goes
   to the artifact repository. A feature branch in the MC site repository pins
   the snapshot. The developer, the MC pipeline (provisional pull request runs)
   and teammates all test with that MC branch (phase 8). An independent verifier
   fills out the test plan. The developer goes through the plan first, so that
   the verifier finds no surprises.
3. **Final integration.** After everyone has tested, reviewed and approved the
   pdf.js PRs, the retro happens (phase 9). Then the PRs merge (PR B first, then
   PR A), the release build is made and uploaded, the MC branch pins the release version, and the MC PR
   is approved and merged (phase 10).

## Rules for the MC site repository

These rules apply to every phase that touches the MC site repository. The site
can be an installed site. It usually has local changes that are not yours.
- Change only the file you edit. Leave all other modified files alone.
- Never run `git stash`, `git clean`, `git reset --hard`, `git checkout .`,
  or `git checkout -- <path>` for files that you did not change.
- Never use `git add -A`, `git add .` or `git commit -a`. Stage and commit by
  path: `git commit -m "..." -- <file>`.
- Do not force a branch switch. If git refuses, stop and tell the user.
- Branching from `origin/master` updates tracked files in the working tree. In an
  installed site, branch from the current `HEAD` unless the user says otherwise.
- If the file you must edit already has changes that you did not make, stop and ask.

## Phase 7 - Local testing (developer, in the user's site)

1. Use the target MC site from phase 1.
2. **Baseline.** Before you install anything, collect the browser console
   messages for a sample document in the viewer, with the site's current viewer
   (in each place where MC shows the viewer; the internal guide lists the places).
   This is the baseline for step 4.
3. Ask if you may install the local build. Build with `npx gulp generic` (fast)
   or `npx gulp mc-build`. The install location in the site is in the README
   ("Building during development"). It must contain the `build` and `web`
   folders. Copy only those folders. Do not delete other site files. **Clear the
   browser cache** (or turn on "Disable cache" in the developer tools), or the
   browser keeps the old viewer. **If Claude drives the browser (step 5),
   Claude's own cache-disable commands are not enough** (see `gotchas.md`,
   "Claude's own cache-disable is not enough"): ask the user to turn on
   "Disable cache" in the DevTools panel attached to that browser window.
   Check the build line in the console:
   `(PDF.js: <version> [<commit>, Mozilla <tag>])`.
4. **Console check.** Open the same document and compare all errors and warnings
   with the baseline.
   - Decide about each **new** message with the user: fix an MC customization,
     update the registry or a page object, or accept it as a harmless upstream
     message. Past new errors pointed to changes that MC had to make.
   - Known existing message: see the "Known issue" in MC-RST-06 of the registry.
5. **Checks that Claude can run (optional, ask first).** Claude can drive a
   browser (the Playwright MCP browser, or a separate Chrome with remote
   debugging if the MCP browser is in use) to do the baseline, the console check,
   and the test plan cases that need no human eye: control visibility, Kangxi
   search, and the console. Rules for this step:
   - Use the test user and the sample document that the user names.
   - Go through the MC pages with the UI (menus, QuickNav, buttons). Do not open
     internal page addresses directly, and do not call page scripts.
   - Do not accept dialogs in a blanket way. Handle each dialog on purpose.
   - Report what Claude did and what it saw. Humans must still check the look
     and feel, printing, form fields in Chromium, and the embedded find scroll.
6. **Locator check inside MC (required).** Follow `webdriver-contract.md`,
   "Checks inside MC", item 2: Claude evaluates each viewer locator of the page
   objects in the live viewer and reports each one in plain words, with the page
   object line number. The user can override and skip this check. Then record
   "skipped by the user" and the reason in the test results.
7. **Test plan.** The developer goes through the whole test plan once before any
   other person does. Ask the user if you should create the copy (phase 8, step 5).
8. **Automated browser tests (smoke subset locally; full test set on the pipeline
   only).** The internal guide's `smoke` list (5 tests or fewer) is the only
   thing to run on a developer machine — offer: (a) run it locally with
   `webdriver-gizmo`; or (b) show the commands, and the user runs them. Do not
   run the full test set (FRS additions, find-helper tests, tests touching
   changed features — the internal guide explains how to find them) locally:
   it is commonly 40-50+ tests and far too slow one browser session at a time.
   That full set belongs in the pipeline (phase 8/10), not here. Run
   `webdriver-gizmo` with no `--config` flag — see the gotcha on this in
   `gotchas.md` ("Build and CI") before guessing at or hunting for a config file.
9. Fix problems with new commits on the fix branch. Record the results.

## Phase 8 - Snapshot build and team testing

1. Ask the user if the developer is ready for team testing.
2. On the fix branch, with a clean tree, run `npx gulp mc-build`. A branch
   other than `mc-master` gets a `-SNAPSHOT` zip: `mcPDFjs-<version>-SNAPSHOT.zip`.
3. **Upload the zip: ask the user first, every time.** Run `npx gulp
   mc-deploy-snapshot` (it runs `mc-build` first). Do not continue until the
   upload has actually succeeded — the task fails with a real error if the
   upload failed, so do not treat a non-zero exit as something to retry blindly;
   read the error. A pin to a missing artifact breaks the site build.
4. **MC feature branch (ask first for each step).** Follow "Rules for the MC site
   repository" above and section "MC site branch and PR" of the internal guide:
   the branch name, the files and lines to change (the pin and the license
   inventory), the commit message, and the PR title and flags. If the branch already exists ask the user if you
   should use it. Do not use it without asking. Use the snapshot version in the pin. Ask before you push and
   before you open the PR. Never add the label that merges the PR.
5. **Test plan page.** If the user agrees, create the copy of the test plan page
   as the internal guide describes. Add a row for each registry entry whose
   `Test:` line has no test plan case and no automated test. Do not change the
   template page without the user's request.
6. **Who tests.** Everyone uses the MC feature branch that pins the snapshot: the
   developer, the pipeline runs and the teammates. Suggest to the user that a
   teammate who did not write the change is the **independent verifier**. The
   verifier fills out the test plan. The developer finishes the plan first
   (phase 7, step 7). Do not assign people; the user does.
7. **Fixes during testing.** A fix is a new commit on the fix branch.
   It needs a new snapshot (new version number): build, upload, change the pin,
   and ask the testers to repeat the affected cases.
8. Record the results. If a test fails, decide: viewer defect, page object
   change, or red flag (see `webdriver-contract.md`).

## Phase 9 - Retro (before the final approval)

Do this when the testing is complete, **before** the pdf.js PR gets its final
approval and merges. No commit may follow the merge unless something went wrong.

1. Update `MC-CUSTOMIZATIONS.md` (new, changed or absorbed entries, new tests).
2. Update `webdriver-contract.md` and the internal guide (new locators, smoke
   subset). The internal guide is in the MC site repository: tell the user which
   changes it needs.
3. Add new items to `gotchas.md` (only items that will recur).
4. Update the test plan template page if the user agrees.
5. Update the README section "Maintaining our fork" if the process changed.
6. Ask the user: "Is there anything else we learned?" Add it.
7. Commit and push the fix branch. Tell the reviewers.

## Phase 10 - Final integration (ask first for each step)

1. Check with the user: PR A and PR B both have their approvals, all test results
   are recorded, and nobody still tests the snapshot.
2. **Merge PR B first: squash it into the merge branch.** Then **merge PR A into
   `mc-master` with a merge commit (never a squash).** The result in `mc-master`
   is Mozilla's merge commit plus one squashed commit with all MC changes. The
   user can do this in GitHub, or ask you to do it. No commit may follow, unless
   something went wrong. Pull `mc-master` after the merge.
3. On `mc-master`, with a clean tree, run `npx gulp mc-build`. The zip is now a
   release build: `mcPDFjs-<version>.zip`.
4. **Upload the release zip: ask the user first, every time.** Run `npx gulp
   mc-deploy-release` (it runs `mc-build` first and deploys to the release
   repository — be careful, this is `mc-master` only). Do not continue until
   the upload has actually succeeded.
5. Tag the build: run `npx gulp mc-tag` on `mc-master`. The tag is
   `v<version>-mc` and its message holds the Mozilla base. Ask the user before
   `npx gulp mc-tag --push` (or show the push command).
6. Ask the user if you may add a Jira comment on the story with the artifact
   version, the tag name and the Mozilla base tag.
7. **Update the MC feature branch** to the release version (same rules as phase
   8, step 4: edit and commit only the lines that the internal guide names, ask
   before the push). Ask the
   teammates to review and approve the MC PR.
8. **The user adds the merge label** to the MC PR (the internal guide names it).
   The pipeline then merges the PR. Never add it yourself. The work is done.
