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

## Early static checks (phase 6)

Run: `node .claude/skills/pdfjs-upstream-update/scripts/verify-customizations.mjs --webdriver <site-root>`
(the script uses `MC_SITE_PATH` if you omit the path). It reads the page object
locations from the internal guide data. It checks that:
- each viewer id that the page objects use still exists in `web/viewer.html`;
- each `data-*` attribute that they read still exists in `web/*.js`;
- each attribute value that they compare with (for example the find states)
  still exists in the viewer source;
- the smoke tests exist.

It skips the check if the internal guide data is not in the site.
**These are early warnings only.** They read files as text. They cannot see the
page that the viewer builds at run time, and they do not prove that a test
passes. A pass here does not replace the checks inside MC below.

## Checks inside MC (phase 7, required)

The viewer must run inside MC for these checks. A viewer on the pdf.js dev
server is not valid, because MC's CSS, page and settings change what is visible.
Claude does these checks. The user does not compare locators by hand.

1. **Run the automated browser tests that use the locators.** Choose the tests
   that search for text (the find helpers) and the tests that read the first text
   span, in addition to the smoke subset. The internal guide names them. If a
   selector or an attribute value changed, these tests fail. Their result is the
   check that counts.
2. **Check each locator in the live viewer (Claude-driven).** Open a document in
   the viewer in MC. For each `css(` and `xpath(` locator of the viewer page
   objects, and for the find attributes and values, evaluate the locator inside
   the viewer frame. Run one search through the UI and read the find result
   attributes. Report each locator in plain words: found, or missing, with the
   page object file and line number.
3. **The user can override.** The user can decide to skip a check, for example
   when no test user is available. Then record "skipped by the user" and the
   reason in the test results and in the PR. Do not skip without the user's
   decision.

## What to do with a failure

For each failure, decide: **locator changed, capability present** (tell the user
which page object line to update, and do not edit it without asking), or
**capability gone** (red flag).

## Find the tests that use the viewer

Search the test folders in the site for the page object class names and for the
page that embeds the viewer (the words are in the internal guide). Group the
matches by folder when you show them to the user.

Choose the tests to run from the changes in this merge. For example, if
`pdf_find_controller.js` changed, choose the tests that search for text. Always
include the tests that use the find helpers and the first-text-span locator,
because the script cannot check those locators.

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
