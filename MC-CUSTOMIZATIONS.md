# MasterControl customizations to pdf.js (registry)

This file is the single list of what MasterControl (MC) changed in pdf.js.
Mozilla's `master` is the baseline. `mc-master` is Mozilla plus these items.

## How to use this file

- Add an entry when you add an MC customization. Do this in the same PR.
- Each entry has an ID, the files it touches, the reason, a sentinel, and a test.
- A **Sentinel** line has this format: `Sentinel: <path> :: <JavaScript regex>`.
  The script `.claude/skills/pdfjs-upstream-update/scripts/verify-customizations.mjs`
  checks that the file contains text that matches the regex. It reads every
  `Sentinel:` line in this file.
- A sentinel proves only that the code is present. It does not prove that the
  code works. Use the **Test** line (an internal test plan case or an automated
  test) for that.
- If Mozilla makes an entry unnecessary, do not delete it. Set
  `Status: absorbed upstream` and keep a behavior test.
- Use the same IDs in the test plan.

Test case IDs (TC-xx) come from the internal test plan for the PDF viewer.

---

## Build, CI and tooling

### MC-BLD-01 Build and deploy gulp tasks
- Files: `gulpfile.mjs`, `package.json` (`gulp-artifactory-upload`)
- Why: Build the `mcPDFjs-<version>.zip` artifact and upload it to Artifactory.
- Detail: Tasks `mc-build`, `mc-deploy-snapshot`, `mc-deploy-release`.
  `isReleaseBranch()` treats only `mc-master` as a release branch. Other
  branches get a `-SNAPSHOT` suffix. Upload reads the environment variables
  `mc_artifactory_url` (the context URL, not stored in the repo),
  `mc_artifactory_user` and `mc_artifactory_api_key`. The MC dependency
  `gulp-artifactory-upload` sits among Mozilla's `package.json` lines. Mozilla
  changes those lines often, so keep the MC line when you resolve conflicts.
- Sentinel: gulpfile.mjs :: gulp\.task\(\s*"mc-build"
- Sentinel: gulpfile.mjs :: function isReleaseBranch
- Detail (build): `mc-build` runs `clean` and `generic`. The build is **not
  minified**. MC changed it from `minified` to `generic` on 2024-06-03 (commit
  8989bd44b), because Mozilla removed the minified viewer. Every release since
  v4.10.133-mc is unminified.
- Detail (tags): `mc-tag` creates the annotated tag `v<version>-mc` for the build
  and refuses on wrong branch, dirty tree, stale build, or an existing tag.
  `--push` pushes it. `mc-build` prints a reminder. `getMozillaBaseTag()` writes
  `mozillaBase` into `build/version.json`, and the tag message has it too.
- Detail (version in the artifact): `mc-build` copies `version.json` (version,
  commit, `mozillaBase`) into the zip as `PDFjs/version.json`. The build label
  that the viewer logs is `<commit>, Mozilla <tag>`. The console line is:
  `PDF <id> [...] (PDF.js: 6.3.415 [ca483c74c, Mozilla v6.3.289])`.
  Use it to check which build a site loads.
- Sentinel: package.json :: gulp-artifactory-upload
- Sentinel: gulpfile.mjs :: gulp\.task\("mc-tag"
- Sentinel: gulpfile.mjs :: mozillaBase: getMozillaBaseTag\(\)
- Sentinel: gulpfile.mjs :: Mozilla \$\{versionInfo\.mozillaBase\}
- Sentinel: gulpfile.mjs :: copyFileSync\(BUILD_DIR \+ "version\.json"
- Test: Run `npx gulp mc-build`. A file `build/mcPDFjs-<version>.zip` must exist,
  and `build/version.json` must have `mozillaBase`. The zip must contain
  `PDFjs/version.json`. Open a document in the viewer: the console line must show
  `Mozilla v<tag>`. On `mc-master`, `npx gulp mc-tag`
  must create `v<version>-mc` and its message must show the Mozilla base.

### MC-BLD-02 `lint-licenses` exemption for `web/mc_options.js`
- Files: `gulpfile.mjs`
- Why: The check requires a `Copyright <year> Mozilla Foundation` header.
  `mc_options.js` is an MC file and cannot have this header.
- Sentinel: gulpfile.mjs :: "web/mc_options\.js"
- Test: Run `npx gulp lint`. It must pass.

### MC-BLD-03 ESLint `sourceType: "module"` for the Chrome extension
- Files: `eslint.config.mjs`
- Why: `extensions/chromium/contentscript.js` imports DOMPurify (see MC-SEC-01).
- Sentinel: eslint.config.mjs :: sourceType: "module"
- Test: Run `npx gulp lint`.

### MC-BLD-04 Codecov upload does not fail CI
- Files: `.github/workflows/ci.yml`, `coverage_browser_tests.yml`,
  `font_tests.yml`, `integration_tests.yml`, `unit_tests.yml`
- Why: Mozilla added Codecov in v6. MC does not use it and has no
  `CODECOV_TOKEN`. Without this change, CI fails on every upload.
- Sentinel: .github/workflows/ci.yml :: fail_ci_if_error: false
- Sentinel: .github/workflows/unit_tests.yml :: fail_ci_if_error: false
- Sentinel: .github/workflows/integration_tests.yml :: fail_ci_if_error: false
- Sentinel: .github/workflows/font_tests.yml :: fail_ci_if_error: false
- Sentinel: .github/workflows/coverage_browser_tests.yml :: fail_ci_if_error: false
- Test: Open the PR. CI must pass.

### MC-BLD-05 Safer test-PDF download logging
- Files: `test/downloadutils.mjs`
- Why: Prevents log injection (CodeQL alert 557). Also writes an empty file and
  a `.error` marker so a partial download is not used as a full file later.
- Sentinel: test/downloadutils.mjs :: sanitizedError
- Sentinel: test/downloadutils.mjs :: \.error`
- Test: Run `npx gulp unittest`. No download errors are expected.

### MC-BLD-06 `dompurify` dependency
- Files: `package.json`, `package-lock.json`
- Why: Needed by MC-SEC-01.
- Gotcha: After the merge, `package-lock.json` must match upstream plus the MC
  additions. Drift makes CI fail (see `gotchas.md`).
- Sentinel: package.json :: "dompurify"
- Test: Run `npm ci`. It must pass.

### MC-BLD-07 MC checks in CI
- Files: `.github/workflows/mc_checks.yml`
- Why: Run the registry sentinels and the public-content check on every push and
  pull request. The public-content check stops MC-internal details (internal
  addresses, page IDs, test IDs, pipeline details, local paths) from entering this
  public repository. Internal details belong in the internal guide in the MC site
  repository.
- Sentinel: .github/workflows/mc_checks.yml :: verify-customizations\.mjs
- Test: Open a PR. The job "MC checks" must pass. A merge from Mozilla fails the
  job when a customization is lost, which is the purpose of the job.

---

## Security

### MC-SEC-01 DOMPurify on the Chrome extension URL
- Files: `extensions/chromium/contentscript.js`
- Why: Stops XSS from a crafted document URL.
- Sentinel: extensions/chromium/contentscript.js :: DOMPurify\.sanitize\(document\.URL\)
- Test: Run `npx gulp lint`. The Chrome extension is not used in MC production.

### MC-SEC-02 Unbiased random number (rejection sampling)
- Files: `web/chromecom.js`
- Why: Fixes CodeQL alert 539 (modulo bias).
- Sentinel: web/chromecom.js :: rejection sampling
- Test: Run `npx gulp lint`.

---

## Search and text

### MC-FND-01 NFKC normalization for all browsers (Kangxi radicals)
- Files: `web/pdf_find_utils.js`
- Status: **absorbed upstream** (checked at v6.3.289). Mozilla rewrote
  `getNormalizeWithNFKC()`. The hardcoded string is only for Firefox. Other
  browsers build the string at runtime, so NFKC applies to all browsers. MC has
  no diff in this file now.
- Why it matters: some PDF generators make Kangxi radicals (for example U+2F3F) and not
  standard CJK characters (for example U+624B). Search fails without NFKC.
- Gotcha: If Mozilla again limits NFKC to Firefox, the MC change must come back.
- Sentinel: web/pdf_find_utils.js :: "NFKC"
- Test: TC-14. The test file `kangxi-search-test.pdf` is attached to the
  internal test plan page. Do not commit the PDF to this repo. The HTML source is in `test-data/kangxi-search-test.html`. To
  rebuild the PDF, print that HTML to PDF with Chrome, then check with
  `pdftotext` that the text has Kangxi code points and no standard CJK
  characters. A standard character in the file makes the test pass without NFKC.

### MC-FND-02 Find scrolls only the viewer container
- Files: `web/pdf_find_controller.js`
- Why: The native `element.scrollIntoView()` also scrolls the outer page of the
  embedded (iframe) viewer. That moved the MC toolbar up about 19 px. MC uses
  pdf.js's own `scrollIntoView()` helper and the offset
  `MATCH_SCROLL_OFFSET_TOP = -50`.
- Sentinel: web/pdf_find_controller.js :: MATCH_SCROLL_OFFSET_TOP
- Sentinel: web/pdf_find_controller.js :: scrollIntoView\(element, \{ top: MATCH_SCROLL_OFFSET_TOP \}\)
- Test: TC-15.

### MC-FND-03 Plain HTML checkboxes in the find bar
- Files: `web/viewer.html`
- Why: Mozilla's custom toggle buttons do not match the MC style.
- Sentinel: web/viewer.html :: <input type="checkbox" id="findHighlightAll"
- Sentinel: web/viewer.html :: <label for="findEntireWord" class="toolbarLabel"
- Test: TC-13.

---

## Feature restrictions

### MC-RST-01 Download and save are disabled
- Files: `web/app_options.js` (`supportsDownloading: false`),
  `web/viewer.html` (`printButton`, `downloadButton`, `secondaryDownload` hidden)
- Why: MC controls file download in its own toolbar.
- Sentinel: web/app_options.js :: MC: downloads/saves disabled
- Sentinel: web/viewer.html :: id="downloadButton" class="toolbarButton hidden"
- Sentinel: web/viewer.html :: id="secondaryDownload" class="toolbarButton labeled hidden"
- Test: TC-01, TC-02, and the automated download test.

### MC-RST-02 Printing is allowed only with `?canPrint=true`
- Files: `web/mc_options.js` (new), `web/viewer.js` (`setMCOptions`),
  `web/app.js` (`supportsPrinting`), `web/pdf_print_service.js`
  (`window.print` guard), `web/app_options.js` (`supportsPrinting: false`)
- Why: the MC page that embeds the viewer sets the URL parameter from the
  document publishing settings. The viewer cannot print without it.
- Sentinel: web/mc_options.js :: canPrint
- Sentinel: web/viewer.js :: function setMCOptions
- Sentinel: web/app.js :: MCOptions\.get\("canPrint"\)
- Sentinel: web/pdf_print_service.js :: MCOptions\.get\("canPrint"\)
- Sentinel: web/viewer.html :: id="printButton" class="toolbarButton hidden"
- Sentinel: web/viewer.html :: id="secondaryPrint" class="toolbarButton labeled hidden"
- Test: TC-05, and the automated print test.
- Note: `secondaryPrint` is used by the WebDriver page object (see
  `webdriver-contract.md`).

### MC-RST-03 Editing and annotation tools are disabled
- Files: `web/viewer.html` (`editorModeButtons` hidden),
  `web/app_options.js` (`annotationMode: 1`)
- Why: MC viewer is read-only. `annotationMode` 1 means render, no interaction.
- Sentinel: web/viewer.html :: id="editorModeButtons" class="toolbarHorizontalGroup hidden"
- Sentinel: web/app_options.js :: MC: ENABLE
- Test: TC-03, TC-11.

### MC-RST-04 Views Manager: only Thumbnails and Outline
- Files: `web/viewer.html`
- Why: Attachments, Layers and the page-management bar are not allowed.
- Sentinel: web/viewer.html :: id="attachmentsViewMenu" class="hidden"
- Sentinel: web/viewer.html :: id="layersViewMenu" class="hidden"
- Sentinel: web/viewer.html :: id="viewsManagerStatus" class="hidden"
- Test: TC-12, TC-06a.

### MC-RST-05 Other hidden controls
- Files: `web/viewer.html`
- Items: `secondaryOpenFile`, `scrollPage` (page scroll mode), `documentProperties`.
- Sentinel: web/viewer.html :: id="secondaryOpenFile" class="toolbarButton labeled hidden"
- Sentinel: web/viewer.html :: id="scrollPage"\s+class="toolbarButton labeled hidden"
- Sentinel: web/viewer.html :: id="documentProperties"\s+class="toolbarButton labeled hidden"
- Test: Manual check of the Tools menu.

### MC-RST-06 Context menu off, `disablePrint` class
- Files: `web/viewer.html`
- Sentinel: web/viewer.html :: oncontextmenu="return false;"
- Sentinel: web/viewer.html :: id="mainContainer" class="disablePrint"
- **Known issue (confirmed inside MC, QX-37066): the context menu is not
  blocked.** MC added `oncontextmenu="return false;"` in 2018 (commit
  `74ecdbf19`) specifically to disable the browser's right-click menu. Mozilla
  later added a Content-Security-Policy meta tag to `viewer.html` (bug
  1960363, commit `94de952b6`); the generic build's policy is `script-src
  'self' 'wasm-unsafe-eval'`, with no `'unsafe-inline'`, so the browser blocks
  the inline `oncontextmenu` attribute as an inline script and the console
  shows "Executing inline event handler violates ... Content Security Policy".
  This predates the current merge — `94de952b6` is already contained in
  `v6.3.289` and in `v6.3.415-mc` (the version in production before this
  update) — so it is a pre-existing production defect, not a regression from
  this merge. The `disablePrint` class is not affected (it is CSS, not an
  inline handler). The fix: add a `contextmenu` listener in `web/viewer.js`
  (a handler attached from an external script is not an inline script, so
  `'self'` already permits it) and remove the dead `oncontextmenu` attributes.
  Deferred as of QX-37066 — raise it as a separate follow-up. The sentinel
  proves only that the attribute text is present, not that it works.
- Test: Right-click the viewer. No menu must appear (fails now). Browser print
  must not show the viewer.

### MC-RST-07 Text-field widgets do not use their own canvas
- Files: `src/core/annotation.js`
- Why: Rendering form-field values on a separate canvas shows wrongly on
  Chromium browsers with hardware acceleration.
- Sentinel: src/core/annotation.js :: this\.data\.hasOwnCanvas = false;
- Test: TC-10, TC-11. Check with `chrome://gpu` on and off.

---

## Configuration defaults

### MC-CFG-01 Print resolution 300
- Files: `web/app_options.js`, `web/pdf_print_service.js`
- Why: Higher print quality. Upstream default is 150.
- Sentinel: web/app_options.js :: value: 300
- Sentinel: web/pdf_print_service.js :: printResolution \|\| 300
- Test: TC-04.

### MC-CFG-02 Default CSS theme is light
- Files: `web/app_options.js` (`viewerCssTheme` default 1 for non-Chrome)
- Sentinel: web/app_options.js :: PDFJSDev\.test\("CHROME"\) \? 2 : 1
- Test: TC-07.

---

## Styling and UI

### MC-UI-01 MC theme, colors and global CSS
- Files: `web/viewer.css`, `web/viewer.html`
- Detail: `color-scheme: only light`. `--mc-*` custom properties on `:root`.
  The `global-complete.css` link points to the MasterControl site CSS. The
  site CSS file is a build artifact and is **not** in this repo.
  MC overrides some upstream `:root` variables. Keep these overrides when
  Mozilla adds or changes variables around them, and check the toggled toolbar
  buttons and dropdowns by eye: `--toggled-btn-color: none`,
  `--dropdown-btn-bg-color` (white) and `--dropdown-btn-border`.
- Sentinel: web/viewer.css :: color-scheme: only light
- Sentinel: web/viewer.css :: --toggled-btn-color: none
- Sentinel: web/viewer.css :: --dropdown-btn-border: 1px solid var\(--field-border-color\)
- Sentinel: web/viewer.css :: --mc-toolbar-bg-color
- Sentinel: web/viewer.html :: global-complete\.css
- Test: TC-06, TC-08.

### MC-UI-02 MC style hook classes
- Files: `web/viewer.html`, `web/viewer.css`, `web/pdf_thumbnail_view.js`
- Classes: `mcToolbar`, `mcViewer`, `mcSidebar`, `mcThumbnail`.
- Rule: Each class needs both the CSS rule and the HTML/JS that applies it.
- Sentinel: web/viewer.html :: toolbarHorizontalGroup mcToolbar
- Sentinel: web/viewer.html :: id="viewerContainer" class="mcViewer"
- Sentinel: web/viewer.html :: sidebar mcSidebar
- Sentinel: web/pdf_thumbnail_view.js :: mcThumbnail
- Sentinel: web/viewer.css :: \.mcSidebar
- Sentinel: web/viewer.css :: \.mcThumbnail
- Test: TC-06, TC-06a.

### MC-UI-03 Views Manager panel position and box sizing
- Files: `web/views_manager.css`, `web/viewer.css`
- Detail: `inset-inline-start: 1px` (v6 changed it to 8px). No global
  `box-sizing: initial !important`. No horizontal scroll bar in
  `#viewsManagerContent` and `#thumbnailsView`.
- Sentinel: web/views_manager.css :: inset-inline-start: 1px
- Test: TC-06a.

### MC-UI-04 Presentation mode button in the main toolbar
- Files: `web/viewer.html`, `web/viewer.js`, `web/toolbar.js`
- Detail: The main toolbar button has the ID `presentationMode`. The Tools menu
  button has the ID `secondaryPresentationMode`. `viewer.js` maps each ID. The
  `toolbar.js` list sends the `presentationmode` event.
- Gotcha: The IDs must match in `viewer.html` and `viewer.js`.
- Sentinel: web/viewer.html :: id="presentationMode"
- Sentinel: web/viewer.html :: id="secondaryPresentationMode"
- Sentinel: web/viewer.js :: "secondaryPresentationMode"
- Sentinel: web/viewer.js :: presentationModeButton: document\.getElementById\("presentationMode"\)
- Sentinel: web/toolbar.js :: eventName: "presentationmode"
- Test: TC-09.

---

## Bug fixes pending upstream

### MC-FIX-01 File loading double-encoding
- Files: `web/app.js`
- Status: **absorbed upstream.** Mozilla fixed issues 20137 and 19990 (commit
  0ac3b8868, first in v6.3.289). MC no longer has its own change in `web/app.js`
  for this.
- Sentinel: web/app.js :: URL\.parse\(file\)\?\.href
  (This proves that Mozilla's fix is still in place. If it fails, MC needs its
  own fix again.)
- Test: No separate case. Opening any document in the viewer uses the `file=`
  parameter, so a document that opens proves this works.

---

## Cross-file dependencies

- `web/viewer.html` button IDs must match `getElementById(...)` calls in
  `web/viewer.js`. After a merge, grep each ID that `viewer.js` uses.
- CSS classes `mcToolbar`, `mcViewer`, `mcSidebar`, `mcThumbnail` need
  `web/viewer.css` + `web/viewer.html` + `web/pdf_thumbnail_view.js` together.
- `MCOptions` use in `web/app.js` and `web/pdf_print_service.js` must agree with
  the hidden print button in `web/viewer.html`.

## Test plan coverage

Every entry names a test plan case (TC-xx), a WebDriver test, or a reason why no
separate case is needed. When you add an entry, add its test in the same PR.
