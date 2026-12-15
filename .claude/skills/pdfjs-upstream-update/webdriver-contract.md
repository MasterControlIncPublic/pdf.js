# WebDriver contract and FRS requirements

MasterControl WebDriver tests use the pdf.js viewer in about 90 test files.
This file explains how to check that an upstream merge does not break them.

## Design rule: derive, do not copy

Lists that someone must keep by hand become out of date. This skill reads the
live files instead:

- The viewer ids and attributes that the tests need are **read from the
  WebDriver page objects** by `scripts/verify-customizations.mjs --webdriver`.
- The tests that use the viewer are **found by a search** of the test folders.
- The FRS documents are **optional input** for the red-flag check. Phase 3 of
  `SKILL.md` works without them.

The only hand-kept data here is the smoke subset (one line, checked by the script).

## Which side is the source of truth

- The **FRS and URS tests are the source of truth.** They prove what MC users
  can do.
- The **WebDriver page objects are not the source of truth.** If Mozilla moves,
  renames or re-lays out a control and the capability still exists, update the
  page object. This is a normal fix.
- If Mozilla **removes or changes the meaning of a capability** that a test
  verifies (for example: Mozilla removes find-in-document), raise a
  **red flag**. Stop the work and tell the user. Do not change the test to make
  it pass.

## Page objects (in the master MC site)

Path from the site root:
`services/presentation/tests/gems/mastercontrol/lib/mastercontrol/pages/`

- `pdf_viewer.rb` - class `PDF_Viewer`. Works in the frame `pdf_viewer_frame`.
  The locators with a `frame` argument belong to pdf.js. The others belong to
  the MC page and are not checked.
- `inline_pdf_viewer.rb` - class `Inline_pdf_viewer`. All locators belong to pdf.js.

The iframe name `pdf_viewer_frame` is set by the MC site page
`services/Presentation/Main/MASTERControl/Vault/view_pdf.cfm`, not by pdf.js.

## Checks to run after the merge

1. Run: `node .claude/skills/pdfjs-upstream-update/scripts/verify-customizations.mjs --webdriver <site-root>`
   (the script uses `MC_MASTER_SITE` if you omit the path). It checks that each
   viewer id and each `data-*` attribute in the page objects still exists in
   `web/viewer.html` and `web/*.js`. It also checks that the smoke tests exist.
2. Check by hand what the script cannot read:
   - CSS paths in the page objects (for example `div.textLayer > span`).
   - The shape of `data-l10n-args` (the find count reads `"total"`).
   Search the page objects for `css(` and `xpath(`, and compare with the viewer.
3. For each failure, decide: **locator changed, capability present** (tell the
   user which page object line to update), or **capability gone** (red flag).

## Find the tests that use the viewer

Search the test folders in the site for these words:
`pdf_viewer`, `PDF_Viewer`, `Inline_pdf_viewer`, `inline_pdf_viewer`, `view_pdf`.
Test files are in
`services/presentation/tests/gems/mastercontrol-test-suite/lib/mastercontrol-test-suite/tests/`.
At the audit (2026-12), 92 files matched. Group them by folder
(`validation/frs`, `validation/urs`, `e2e/...`) when you show them to the user.

Choose the tests to run from the changes in this merge. For example, if
`pdf_find_controller.js` changed, choose the tests that call `pdf_contains?`,
`search_for_text` or `can_find_text?`.

## Smoke subset

Smoke: 22268, S-03096, S-03098, S-03099, S-03100, S-03104, s-07107, S-17551

This list comes from the "Automation" section of the Confluence test plan. It
can take a long time to run. The user may shorten it. Keep the `Smoke:` line in
this exact format. The script reads it.

## FRS documents (optional)

The FRS documents (PDF Publishing, Documents, Copies) are re-issued every
release. The skill does not need them. Use them only when the user can supply
them.

- **With the FRS PDFs:** extract the text (`pdftotext -layout`). Search for
  "PDF Viewer", "viewer", "find", "search", "print", "download", "presentation".
  Each requirement row shows the requirement text and its test ID. Compare each
  requirement with the viewer capability in the release notes and the merged
  `web/viewer.html`.
- **Without the FRS PDFs:** do the same check with the test files. Read the
  tests that you found above. List the viewer actions they perform (open, page
  navigation, zoom, find, print, details tabs). Confirm that the merged viewer
  still has each action. Tell the user that the FRS check was skipped.

Snapshot from FRS v2027.1 (orientation only, not used for gating):

| FRS | Requirement (short) | Test ID |
| --- | --- | --- |
| PDF Publishing 4.1.1 | Native and PDF versions have the same content | S-03094 |
| PDF Publishing 4.2 | Published main file can be viewed in the browser | S-14506 |
| PDF Publishing 4.2.1.1 | Details tab shows document data | S-13092 |
| PDF Publishing 4.2.1.2 | Attachments and Links tab | S-13295 |
| PDF Publishing 4.2.1.3 | Custom Fields tab | S-13294 |
| PDF Publishing 4.2.1.4 | Workflow tab | S-16162 |
| PDF Publishing 4.2.2 | InfoCard opens from the inline viewer | S-13870 |
| PDF Publishing 4.2.3 / 4.2.4 | Published and native files download from the viewer | S-13228 |
| Documents 7.7 | Start a Real-Time collaboration from the PDF viewer | S-17753 |

These tests are good additions to the smoke subset. They cover the FRS 4.2
requirements and the find function, which the smoke subset does not cover.
