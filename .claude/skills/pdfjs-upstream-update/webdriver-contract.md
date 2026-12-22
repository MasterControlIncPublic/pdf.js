# Checking the automated browser tests against a new viewer

MasterControl runs automated browser tests (WebDriver) that use the pdf.js
viewer. This file explains how to check that an upstream merge does not break
them. The locations of the page objects, the tests and the smoke subset are in
the internal guide (see "Internal guide" in `SKILL.md`). They are not in this
public repository.

## Design rule: derive, do not copy

Lists that someone must keep by hand become out of date. This skill reads the
live files instead:

- The viewer ids and attributes that the tests need are **read from the
  WebDriver page objects** by `scripts/verify-customizations.mjs --webdriver`.
- The tests that use the viewer are **found by a search** of the test folders.
- Requirements documents are **optional input** for the red-flag check. The
  capability check in `SKILL.md` works without them.

The only hand-kept data is the smoke subset (one list, checked by the script).

## Which side is the source of truth

- The **formal requirement and validation tests are the source of truth.** They
  prove what MC users can do.
- The **WebDriver page objects are not the source of truth.** If Mozilla moves,
  renames or re-lays out a control and the capability still exists, update the
  page object. This is a normal fix.
- If Mozilla **removes or changes the meaning of a capability** that a test
  verifies (for example: Mozilla removes find-in-document), raise a
  **red flag**. Stop the work and tell the user. Do not change the test to make
  it pass.

## Checks to run after the merge

1. Run: `node .claude/skills/pdfjs-upstream-update/scripts/verify-customizations.mjs --webdriver <site-root>`
   (the script uses `MC_MASTER_SITE` if you omit the path). It reads the page
   object locations from the internal guide data. It checks that each viewer id
   and each `data-*` attribute that the page objects use still exists in
   `web/viewer.html` and `web/*.js`. It also checks that the smoke tests exist.
   It skips the check if the internal guide data is not in the site.
2. Check by hand what the script cannot read:
   - CSS paths in the page objects (for example `div.textLayer > span`).
   - The shape of `data-l10n-args` (the find count reads `"total"`).
   Search the page objects for `css(` and `xpath(`, and compare with the viewer.
3. For each failure, decide: **locator changed, capability present** (tell the
   user which page object line to update), or **capability gone** (red flag).

## Find the tests that use the viewer

Search the test folders in the site for the page object class names and for the
page that embeds the viewer (the words are in the internal guide). Group the
matches by folder when you show them to the user.

Choose the tests to run from the changes in this merge. For example, if
`pdf_find_controller.js` changed, choose the tests that search for text.

## Requirements documents (optional)

The product requirement documents are re-issued every release. The skill does
not need them. Use them only when the user can supply them.

- **With the documents:** extract the text (`pdftotext -layout`). Search for
  "viewer", "find", "search", "print", "download", "presentation". Each
  requirement row shows its text and the test that proves it. Compare each
  requirement with the viewer capability in the release notes and the merged
  `web/viewer.html`.
- **Without the documents:** do the same check with the test files. Read the
  tests that you found above. List the viewer actions they perform (open, page
  navigation, zoom, find, print, details tabs). Confirm that the merged viewer
  still has each action. Tell the user that the requirements check was skipped.
