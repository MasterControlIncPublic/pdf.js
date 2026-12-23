# Gotchas

Keep an item only if all of these are true:
- It will probably happen again.
- It is not already in the registry, `SKILL.md` or the README.
- It is not obvious.

Do not record the conflicts or fixes of one merge here. A customization detail
belongs in `customizations.md`. Say what happens, and what to do. Write in
Simplified Technical English (short sentences, active voice). The retro phase of
`SKILL.md` is the time to add items.

## Git and tags

- **Junk upstream tag.** Mozilla's repository has a tag named `vundefined`. Use
  only tags that match `^v[0-9]+\.[0-9]+\.[0-9]+$`.
- **Sync master with tags.** The GitHub "Sync Fork" button does not copy tags.
  Use `git push --tags origin master`.
- **Use a merge commit, not a squash,** for the upstream merge PR. A squash
  removes Mozilla's history and makes the next merge hard.
- **Compare against the last merged tag** to see only the MC changes:
  `git diff <last-tag> mc-master`. The GitHub compare view can mislead because of
  how it reads merge history.
- **Wrong conflict resolutions hide in the clean part of a merge.** Past merges
  needed later fixes (for example the find-bar labels). After each merge, run
  the sentinel script, and read the whole `web/viewer.html` diff against the
  upstream tag, not only the conflict hunks.

- **A second GitHub account is needed.** The fork is in a different organization,
  and the MC managed account cannot access it. After a long break, the key, the
  SSH config or the membership may be gone. Run `scripts/check-github-access.mjs`
  at the start of every run (README, "Access to this repository").

## Build and CI

- **`package-lock.json`.** Keep it equal to upstream's lock file plus only the MC
  additions. Regenerate it (`npm install --package-lock-only`). Do not merge it
  by hand. Drift makes CI fail.
- **`lint-licenses`.** It requires a Mozilla copyright header in every file. A new
  MC file needs an entry in `NON_STANDARD_HEADER_FILES` (`gulpfile.mjs`).
- **Codecov.** Mozilla's workflows fail without a Codecov token. Mozilla can add
  workflow files. Check each new upload step for `fail_ci_if_error`.
- **Lint after every merge.** Mozilla changes the lint rules often. Run
  `npx gulp lint` before you push.
- **Snapshot and release deploy tasks are broken.** The preferred tasks are
  `gulp mc-deploy-snapshot` and `mc-deploy-release`. Until we fix them, build
  with `gulp mc-build` and upload the zip by hand (see the internal guide). When
  the tasks work again, update the README, the internal guide and this item.
- **Test-PDF downloads.** `npx gulp unittest` and the reference tests download
  PDFs. A bad network leaves empty files. Delete the empty file and its `.error`
  marker, and run again.

## Viewer

- **Themed site CSS is not in this repository.** `viewer.html` links
  `../../../../css/global-complete.css`. That path exists only inside an MC site.
  A viewer on the pdf.js dev server has no MC site CSS. Test inside MasterControl.
- **Upstream HTML moves.** Mozilla changes the toolbar, the views manager and the
  find bar in most releases. Compare the `id` values that `web/viewer.js` reads
  with `web/viewer.html`.
- **Find results use Fluent (l10n).** `#findResultsCount` gets its text from
  `data-l10n-id` and `data-l10n-args`. The WebDriver page object reads these
  attributes. A change in `pdf_find_bar.js` can break find tests.

## Process

- **Do the retro before the PR is final.** No commits may follow it. If you learn
  something after release, make a small follow-up PR.
- **Temporary test lists.** A PR that runs more automated tests can add test IDs
  to a pipeline list. The team removes them after the run. Tell the user to
  revert the change, and never report it as a defect (see the internal guide).
