# Gotchas

Add new items at the top of each section. Say what happened, and what to do.
Write in Simplified Technical English (short sentences, active voice).

## Git and tags

- **Junk upstream tag.** Mozilla's repo has a tag named `vundefined`. Use only
  tags that match `^v[0-9]+\.[0-9]+\.[0-9]+$`.
- **Sync master with tags.** The GitHub "Sync Fork" button does not copy tags.
  Use `git push --tags origin master` after a manual merge.
- **Use a merge commit, not a squash,** for the upstream merge PR. A squash
  removes Mozilla's history and makes the next merge hard.
- **Compare against the last merged tag** to see only MC changes:
  `git diff <last-tag> mc-master`. The GitHub compare view can mislead because of
  how it reads merge history.
- **Bad past merges.** QX-14030 had to redo the v3.11.174 merge. Later merges
  also left wrong conflict resolutions (for example find-bar labels, v5.4.624).
  After each merge, run the sentinel script and look at the whole `viewer.html`
  diff against the upstream tag, not only the conflict hunks.
- **Tag every release with `gulp mc-tag`.** The 6.x releases had no `-mc` tag
  until `v6.3.415-mc` was added by hand on 2026-12 (commit `ca483c74c`). The tag
  name is `v<artifact version>-mc`. The Mozilla base is in the tag message and in
  `version.json` (`mozillaBase`), not in the name.

- **README always conflicts.** The MC section sits at the top of `README.md`,
  above Mozilla's header. Every merge conflicts there. Keep the MC section and
  Mozilla's README below it. (A dry run against v6.5.438 showed 1 hunk.)
- **Mozilla removes dependencies.** v6.5.438 removed `gulp-cli` from
  `package.json`. The MC line `gulp-artifactory-upload` sits next to it and
  conflicts. Keep `gulp-artifactory-upload`, accept Mozilla's removals, and
  regenerate `package-lock.json` (do not hand-merge its 17 hunks).
- **Both sides add to the end of `web/viewer.css`.** The MC block and Mozilla's
  new blocks conflict. Keep both. Check that new upstream CSS variables
  (for example `--toggled-btn-text-color`) are not hidden by an MC override.

- **Import order lint error after the merge.** After you keep both imports in
  `gulpfile.mjs`, `gulp lint` fails with `sort-imports` ("multiple" before
  "single"). Put `import { Marked, TextRenderer } from "marked";` before
  `import artifactoryUpload ...`.
- **`--toggled-btn-color: none` (viewer.css) is an MC override.** Keep it when
  Mozilla adds variables around it, and check the toggled toolbar buttons by eye.
  Also keep MC's `--dropdown-btn-bg-color` and `--dropdown-btn-border`.

## Build and CI

- **`package-lock.json` drift.** Keep the lock file equal to the upstream lock
  file plus only the MC additions. Drift made CI fail on the v6.3.289 merge.
- **`lint-licenses`.** It requires a Mozilla copyright header in every file.
  New MC files need an entry in `NON_STANDARD_HEADER_FILES` (`gulpfile.mjs`).
- **Codecov.** Mozilla's workflows fail without a Codecov token. Mozilla can add
  new workflow files. Check each new upload step for `fail_ci_if_error`.
- **Lint failures after a merge.** The v6.3.289 merge needed a separate lint-fix
  commit. Run `npx gulp lint` before you push.
- **Snapshot and release deploy tasks are broken** (QX-18361). The preferred
  tasks are `gulp mc-deploy-snapshot` and `mc-deploy-release`. Until we fix them,
  build with `gulp mc-build` and upload the zip with
  [generic-artifactory-zip-uploader](https://github.com/MasterControlInc/generic-artifactory-zip-uploader).
  When the tasks work again, update the README, `SKILL.md` and this item.
- **Version number.** `mc-build` gets the version from the commit count since
  `pdfjs.config` `baseVersion`. The MC number (for example 6.3.415) is not the
  Mozilla number (6.3.289). Make sure the tag message says both.
- **Artifactory variable names** are `mc_artifactory_user` and
  `mc_artifactory_api_key` (read in `gulpfile.mjs`).
- **Build on a clean tree.** Uncommitted changes go into the zip.
- **Only `mc-master` builds a release name.** Other branches get `-SNAPSHOT`.

## MC site repository

- **Installed sites hold other people's changes and local files** (for example
  `cacerts`, `MediaPlayer.cfc`). Touch only your files. Never stash, clean or
  hard-reset (see phase 10 in `SKILL.md`).
- **`trigger pipeline` merges the PR.** Never add it. A red `pr-head` is normal
  without it.
- **`Test Only` and `#REQUIRES ...#` in a PR title are pipeline flags.** They
  do not describe the PR contents.
- **Past PR names (mastercontrol):** #5762 `QX-33029-merge-mozilla-v6.3.289-into-mc-master`,
  #4199 `QX-27623_updatePDFjs_v5.4.624_master`. New pattern:
  `<JIRA>_update-PDF.js_mozilla-v<tag>_Master_Version<major>.<minor>`.

## Viewer

- **Themed site CSS is not in this repo.** `viewer.html` links
  `../../../../css/global-complete.css`. That path exists only inside an MC site.
  A viewer opened from the pdf.js dev server has no MC site CSS.
- **Upstream HTML moves.** Mozilla changes the toolbar, the views manager, and
  the find bar in most releases. Read the full `web/viewer.html` diff, and
  compare the `id` values that `web/viewer.js` reads.
- **NFKC (Kangxi) fix was absorbed by upstream** at v6.3.289. Check again each
  run (see MC-FND-01).
- **Find results use Fluent (l10n).** Since v5, `#findResultsCount` gets its text
  from `data-l10n-id` and `data-l10n-args`. The WebDriver page object reads
  these attributes. A change in `pdf_find_bar.js` can break find tests.
- **Test-PDF downloads.** `npx gulp unittest` and the reference tests download
  PDFs. A bad network leaves empty files. Delete the empty file and the
  `.error` marker, and run again.

## Process

- **Do the retro before the final PR is ready.** Update the registry, this file
  and the test plan template as the last commits. No commits should follow it.
  If you learn something after release, make a small follow-up PR.
- **`tests.txt` swap.** The PR for the WebDriver run puts test IDs in
  `pipeline/TestSets/tests.txt` (or `SuperTests.txt`). The team removes them
  after the run. Always tell the user to revert the change. Never report the
  swap as a defect.
- **Jenkins `pr-head` is red until the "trigger pipeline" label is added.**
  This is normal.
- **PR titles control Jenkins.** "Test Only" and `#REQUIRES ...#` tags choose
  pipeline behavior. They are not a claim about what the PR changes.
- **Open the PR in MC's repository, not Mozilla's.**
