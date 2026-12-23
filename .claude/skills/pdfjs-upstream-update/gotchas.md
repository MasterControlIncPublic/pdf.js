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
- **Endpoint security software can strip downloaded test PDFs.** On some
  machines, endpoint security software quarantines or empties the PDFs that
  `npx gulp unittest` downloads, every time, not only on the first run. The
  failures all say `InvalidPDFException: The PDF file is empty`. Deleting the
  empty files and the network check both look fine, and the failures still
  come back. Ask the user if their endpoint security software intercepts
  downloads. If so, these failures are local-environment noise, not a defect
  from the merge. Check the list of failing test names stays the same across
  a retry: that is the signature of this gotcha, not a new regression.
- **`webdriver-gizmo` finds its own config. Do not go looking for one.** Run it
  exactly as `bundle exec ruby bin/webdriver-gizmo <test-list-file> [--output
  <path>] [--testsuite-name <name>]`, from the `mastercontrol-test-suite` gem
  directory, with no `--config` flag. If the site is already set up for
  WebDriver testing, the suite resolves its own configuration (for example an
  `admin_user` key, and a site URL that is not the shared QA pool's
  `qaweb.qalab.mc`) without help. Do not read `default_configuration.json` to
  hunt for a config to pass in, and do not ask the user for one: that file is a
  shared QA-pool default, not this site's config, and passing `--config` with
  it (or a guessed path) points the run at the wrong environment. The flag is
  `--testsuite-name`, not `--xml_testsuite_name`.
- **Only run the internal guide's small `smoke` list locally.** The full
  viewer-related test set (FRS additions, find-helper tests, coversheet-admin
  tests found by searching the test folder) is commonly 40-50+ tests. Running
  that with `webdriver-gizmo` on a developer machine, one browser session at a
  time, takes a very long time. It belongs in the pipeline
  (`pipeline/TestSets/SuperTests.txt`), not local testing. If asked to "run the
  tests locally," run only `smoke`, and offer the full set as a pipeline run
  instead.
- **A test using the native Acrobat page object fails locally, even though it
  passes on test infrastructure.** A test that drives `pdf.rb`
  (`mastercontrol/lib/mastercontrol/pages/pdf.rb`, `WIN32OLE.new('AutoItX3.Control')`)
  automates Adobe Acrobat Reader DC through AutoIt — a different, native-PDF
  page object that has nothing to do with the pdf.js inline viewer. It fails
  with `WIN32OLE::RuntimeError: unknown OLE server: 'AutoItX3.Control'` on a
  developer machine without AutoIt and Acrobat Reader DC installed. That is an
  environment gap, not a pdf.js defect. Before adding a test to the local
  `smoke` list, search it for `pdf.rb`, `mc.pdf`, or `AutoItX3`; if it matches,
  it belongs in the pipeline-only run instead.

## Viewer

- **Themed site CSS is not in this repository.** `viewer.html` links
  `../../../../css/global-complete.css`. That path exists only inside an MC site.
  A viewer on the pdf.js dev server has no MC site CSS. Test inside MasterControl.
- **Upstream HTML moves.** Mozilla changes the toolbar, the views manager and the
  find bar in most releases. Compare the `id` values that `web/viewer.js` reads
  with `web/viewer.html`.
- **Claude's own cache-disable is not enough when Claude drives the browser.**
  A CDP command such as `Network.setCacheDisabled` from the Playwright MCP
  browser does not stop the browser from serving the old viewer after a new
  build is installed, even after a hard reload. The fix is the manual one in
  phase 7, step 3: ask the user to turn on "Disable cache" in the DevTools
  panel attached to that same browser window. That setting worked where the
  programmatic one did not. Check the console build line
  (`PDF.js: <version> [<commit>, Mozilla <tag>]`) after the fix, not only the
  reload, to confirm the new build is the one that loaded.
- **Find results use Fluent (l10n).** `#findResultsCount` gets its text from
  `data-l10n-id` and `data-l10n-args`. The WebDriver page object reads these
  attributes. A change in `pdf_find_bar.js` can break find tests.

## Process

- **Do the retro before the PR is final.** No commits may follow it. If you learn
  something after release, make a small follow-up PR.
- **Temporary test lists.** A PR that runs more automated tests can add test IDs
  to a pipeline list. The team removes them after the run. Tell the user to
  revert the change, and never report it as a defect (see the internal guide).
