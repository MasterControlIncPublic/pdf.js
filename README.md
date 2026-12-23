# MasterControl Fork info
We forked PDF.js to apply a few customizations to its viewer. We work from a branch named `mc-master`. We also added gulp tasks that build the viewer and deploy it to our Artifactory instance. After you check out `mc-master`, use the instructions in the original README (below) to install the dependencies.

> **Heads up: you need a second GitHub account for this repository.** This fork is in the `MasterControlIncPublic` GitHub organization. Your MasterControl work account (a GitHub Enterprise Managed User) cannot access it. You need another GitHub account that is a member of that organization, and an SSH setup that uses it for this repository only. See [Access to this repository](#access-to-this-repository). To test your setup, run `node .claude/skills/pdfjs-upstream-update/scripts/check-github-access.mjs`.

## Access to this repository
Most MasterControl repositories use your managed work account. This one does not. A managed account cannot read or write a repository in a different organization, and it cannot open pull requests there. You will see errors such as `Repository not found`, `Permission denied (publickey)`, or `As an Enterprise Managed User, you cannot access this content`.

You need:
- a GitHub account that is **not** your managed work account;
- membership of the `MasterControlIncPublic` organization with write access to `pdf.js` (ask an owner of the organization);
- an SSH key for that account, and an SSH host alias that uses it only for this repository.

### One-time setup
1. **Make an SSH key for the second account.** Run `ssh-keygen -t ed25519 -f ~/.ssh/id_ed25519_mcPublic -C "pdf.js fork"`. Add the public key (the `.pub` file) to the second account: GitHub > Settings > SSH and GPG keys. Never share or commit the private key.
2. **Add a host alias to your SSH config.** The file is `~/.ssh/config` (on Windows: `C:\Users\<you>\.ssh\config`). Add this block:
    ```
    Host github.com-mcPublic
      HostName github.com
      User git
      IdentityFile ~/.ssh/id_ed25519_mcPublic
      IdentitiesOnly yes
    ```
   SSH then uses the second account's key for this alias only. Your work key stays in use for all other repositories. `IdentitiesOnly yes` is important: without it, SSH can offer your work key first.
3. **Use the alias in the remote.**
   - New clone: `git clone git@github.com-mcPublic:MasterControlIncPublic/pdf.js.git`
   - Existing clone: `git remote set-url origin git@github.com-mcPublic:MasterControlIncPublic/pdf.js.git`
   - Keep `upstream` as `https://github.com/mozilla/pdf.js.git`. It needs no account.
4. **Set your commit identity for this repository only.** This is a public repository, so the name and email show in the history. Run `git config user.name "Your Name"` and `git config user.email "<address you want to be public>"` (no `--global`). GitHub offers a no-reply address in Settings > Emails.
5. **Check it.** `ssh -T git@github.com-mcPublic` must answer `Hi <second account>!`. Then run `node .claude/skills/pdfjs-upstream-update/scripts/check-github-access.mjs`. It checks the remote, the alias, the account, read and write access, and `gh`, and it tells you what to fix. It does not read your keys or change any setting.

### Pull requests
Open and change pull requests as the second account. With the managed account, `gh pr create` fails with the error above. Choose one way:
- **A separate `gh` profile (recommended).** It works like the SSH alias: `gh` acts as the second account for this repository only, and your normal `gh` login (the managed account) does not change. Scripts and Claude can then open and merge pull requests for you.
  1. **Log in once**, in a normal terminal window (not inside Claude Code, because the login asks you to press Enter).
     - PowerShell: `$env:GH_CONFIG_DIR = "$HOME\.config\gh-mcpublic"; gh auth login --hostname github.com --git-protocol ssh --skip-ssh-key --web --clipboard`
     - Bash: `GH_CONFIG_DIR="$HOME/.config/gh-mcpublic" gh auth login --hostname github.com --git-protocol ssh --skip-ssh-key --web --clipboard`

     > **Watch the browser.** The command prints a one-time code (and copies it with `--clipboard`), and then it opens your **default browser**. That browser is probably signed in to your **enterprise (managed) account**. Authorizing there gives `gh` the wrong account. Close that window. Instead, open **https://github.com/login/device** yourself in a browser or browser profile that is signed in to the **second (public) account**, and enter the code there. Check the account name that GitHub shows before you approve.

     `--hostname github.com` names the GitHub **server**. Do not put the SSH host alias there. `gh` talks to GitHub over HTTPS with its own token, and it does not use your SSH config. `git push` still uses the remote URL and the SSH alias.
  2. **Set the user environment variable `PDFJS_GH_CONFIG_DIR`** to the **full path** of that folder (for example `C:\Users\<you>\.config\gh-mcpublic`; a `~` is not expanded in an environment variable). **Restart the terminal and Claude Code afterwards**, or they do not see the new variable. The check script and the skill use it. Do **not** set `GH_CONFIG_DIR` itself as a permanent variable: every program that runs `gh` would then act as the second account.
  3. **For your own commands,** set `GH_CONFIG_DIR` for that one command. Bash: `GH_CONFIG_DIR="$PDFJS_GH_CONFIG_DIR" gh pr create ...`. PowerShell: `$env:GH_CONFIG_DIR = $env:PDFJS_GH_CONFIG_DIR; gh pr create ...`

  The folder holds only the second account's login. It is a separate, empty `gh` profile, and it does not need your normal `gh` account. Your normal profile is not changed. If the system keyring is not available, `gh` stores the token in a file in this folder, so protect the folder.
- **Switch accounts.** Run `gh auth login` for the second account in the normal profile. Run `gh auth switch --user <second account>` before work on this repository and switch back for MasterControl repositories. `gh auth status` shows the active account. This is easy to forget.
- **A browser.** Sign in to GitHub with the second account in a separate browser profile, and use the website.
- **A token in `GH_TOKEN`** overrides the `gh` login for a command. We do not recommend it. If you use it, use a fine-grained token that is limited to this repository, and never put it in a file, a commit or a chat.

### Common problems
- **`Repository not found` or `Permission denied` on fetch or push:** SSH is using the wrong key, or the account is not in the organization. Run the check script and `ssh -T git@github.com-mcPublic`.
- **It worked before, and now it fails after a long break:** the key can be removed from the account, the SSH config can be replaced, or the organization membership can end. Run the check script.
- **A password prompt appears:** the remote uses HTTPS. Use `git remote set-url` as in step 3.
- **Your work email shows in the history:** set the identity for this repository (step 4). Commits that are already pushed keep the old identity.

## Maintaining our fork
The `master` branch in our fork must be identical to `master` in Mozilla's repository. It is always safe to sync `master` with upstream and push it to our repository. No special testing is necessary.

### Updating to a new Mozilla release
There are two ways to do this update. **Use one of them for the complete update. Do not mix them.**

- **Option A (recommended): the Claude Code skill.** Open Claude Code in this repository and run:

      /pdfjs-upstream-update QX-12345

  Use the Jira key of your story. The skill guides the complete update: it chooses a release with you, merges it, checks the customizations, helps you test, and helps you release. It stops and asks before it does anything that other people can see (for example a push of `master`, a wiki page, or an upload). The skill is in [`.claude/skills/pdfjs-upstream-update/`](.claude/skills/pdfjs-upstream-update/SKILL.md).
- **Option B: the manual steps.** Do the steps in "Manual update, step 1" and "Manual update, step 2" below, then "Testing the viewer after a merge" and "Deploying an artifact to Artifactory". The skill does the same steps.

### Manual update, step 1: synchronize `master` with upstream
(Option A does this for you.)

`master` is an untouched copy of Mozilla's `master`. You can synchronize it as often as you want. The sync has no effect on MC functionality.

Do the sync manually:

- Add the upstream remote to your working copy.
    ```
    $ git remote add upstream git@github.com:mozilla/pdf.js.git
    $ git fetch upstream
    ```
- Merge `upstream/master` into the `master` of our fork (`master`, not `mc-master`).
    ```
    $ git switch master
    $ git merge upstream/master
    ```
- Push `master` to our fork's repository. Include the new tags.
    ```
    $ git push --tags origin master
    ```

Do not use the "Sync Fork" button in the GitHub UI. It does not copy the tags.

### Manual update, step 2: merge a release into `mc-master`
(Option A does this for you.)

Do this after you sync `master`. Keep this work separate from your story or defect work. This gives a clearer history.

- Choose a mozilla release to merge. Choose a release tag, not `master`. The `master` branch can have unreleased and untested functionality.
- Merge the tag into a new branch that is based on `mc-master` (the **merge branch**). The first command creates the branch and switches to it. Name the branch `<JIRA>_merge-mozilla-v<tag>-into-mc-master`.
    ```
    $ git switch -c QX-12345_merge-mozilla-v6.3.289-into-mc-master mc-master
    $ git merge v6.3.289
    ```
- Resolve the merge conflicts. These suggestions can help:
  - Compare `mc-master` with the last upstream tag that it contains. This shows only the MC changes. Use the GitHub compare tool, but be aware that it can mislead because of how it reads merge history: https://github.com/MasterControlIncPublic/pdf.js/compare/v4.3.136...MasterControlIncPublic:pdf.js:mc-master
  - Or use this command: `git diff v4.3.136 mc-master`
- Commit the merge. This merge commit holds Mozilla's changes and only the conflict resolutions that the merge needs. Add no other commit to the merge branch.
- Create a second branch from the merge branch (the **fix branch**): `<JIRA>_merge-mozilla-v<tag>-post-merge-mc-fixes`. Do all other work on it: restore or adjust MC customizations, fix problems that the new release causes, update the registry and the docs, and add tests. Many commits are fine.
- Make sure that the MC customizations are still in place and that the viewer works. Install the build from the fix branch in an MC site and run the test plan (see "Testing the viewer after a merge").
- Open two PRs:
  - **PR A:** the merge branch into `mc-master`. It merges with a **merge commit, not a squash**. A merge commit keeps Mozilla's commit history. It also makes future merges possible. Put the Mozilla version in the PR title.
  - **PR B:** the fix branch into the **merge branch**. It merges with a **squash**. Reviewers read PR B for the MC-specific changes. PR A mostly shows Mozilla's own changes.
  - **Select our repository when you create the PRs. Do not select Mozilla's repository.**
- When both PRs are approved, merge PR B first (squash into the merge branch), then PR A (merge commit into `mc-master`). The result is Mozilla's merge commit plus one squashed commit with all MC changes. No commit may follow.
- This PR pair must go in before your story branch PR.

### Feature Work
Do new feature work on a feature branch that is based on `mc-master`.

Use a **squash merge PR for new feature work**. This keeps the development commits out of the `mc-master` history.

### Changes We Have Made From Mainline
The customizations registry lists all MC customizations:
[`MC-CUSTOMIZATIONS.md`](MC-CUSTOMIZATIONS.md).
Each entry has the files, the reason, a sentinel check, and a test.
Add an entry in the same PR as each new customization.

To check that all customizations remain in place, run this command from the repository root:

    $ node .claude/skills/pdfjs-upstream-update/scripts/verify-customizations.mjs

### Testing the viewer after a merge
1. Run the customization check from the repository root. All checks must pass:

       $ node .claude/skills/pdfjs-upstream-update/scripts/verify-customizations.mjs

2. Run `gulp mc-build`. Install the result in an MC site (see "Building during development").
   **Test the viewer inside MasterControl.** Do not test it alone on the dev server. The viewer needs the MC site CSS and the MC page that embeds it.
3. Copy the internal test plan page for the PDF viewer to a new page for your story. Do each test case on the new page, and record the result. The internal guide (see the skill) says where the test plan is and which automated tests to run.

### Building during development
To build for use in MasterControl during development, run one of these commands:

    $ gulp generic

This builds PDF.js quickly for development. The result is not minified or packaged.

    $ gulp mc-build

This builds the `generic` viewer (not minified, because Mozilla removed the minified viewer) and puts it in a zip file named `mcPDFjs-<version>.zip`. We deploy this file to Artifactory.

Copy the result (or unzip the MC artifact) into `<site>/services/StaticContent/js/PDFjs/`. The folder must contain the `build` and `web` folders.

### Testing

The PRs run automated tests. To run them locally, use commands such as `gulp unittest`. To fix some lint errors automatically, add the `--fix` argument.

#### Browser Selection Cheatsheet
The Firefox unit test runner sometimes fails. These commands can help:
```bash
gulp unittest                # Both Firefox and Chrome (default)
gulp unittest --noFirefox    # Chrome only
gulp unittest --noChrome     # Firefox only
gulp unittest --headless     # Headless mode (faster)
```


### Deploying an artifact to Artifactory
Make sure that you have no uncommitted changes. The build puts them in the zip file. Set these environment variables (the names that `gulpfile.mjs` reads): `mc_artifactory_url` (the Artifactory context URL, `https://<host>/artifactory`, the same value as for the other MC repositories), `mc_artifactory_user` and `mc_artifactory_api_key`. The password can be your Artifactory API key. The deploy tasks call `mc-build` first.

> **Known issue (QX-18361):** The deploy tasks `mc-deploy-snapshot` and `mc-deploy-release` are the preferred method, but they do not work now. Use the workaround below until we fix them. When the tasks work again, remove the workaround.

**Workaround: upload the zip file manually.**
1. Run `$ gulp mc-build`.
2. Copy the `.zip` file from the `build` folder into the `generic-artifactory-zip-uploader` (see the internal guide for where to find it). Follow the README of that repository.

#### Deploying a snapshot
Preferred: `$ gulp mc-deploy-snapshot`. Until the task works, use the workaround above.

#### Deploying a release
**Build releases only from `mc-master`.** A release goes directly to our `libs-release-local` repository. **Be careful.**

Preferred: `$ gulp mc-deploy-release`. Before you run it, make sure that the version in `pdfjs.config` is correct. Until the task works, use the workaround above.

Tag the commit that you deployed. Run this task on `mc-master` after `mc-build` and after you upload the zip file:

    $ npx gulp mc-tag

The task refuses to run if you are not on `mc-master`, if the working tree has uncommitted changes, if HEAD is not the commit that `mc-build` built, or if the tag already exists. Add `--push` to push the tag to `origin`. Without `--push`, the task prints the push command. `mc-build` also prints a reminder when the tag does not exist.

Our tag pattern is `v<version>-mc`, for example `v6.3.415-mc`. The version is the version of the `mcPDFjs` artifact, so you can find the tag from the pinned version in the MC site repository without a lookup. The `-mc` suffix shows that the build is from `mc-master` and not from Mozilla. The commit count that makes the version number is different on `mc-master`, so the MC version number is usually behind the Mozilla PDF.js number.

The Mozilla release that the build is based on is not in the tag name. It is in these places:
- The tag message. Show it with `git tag -n9 v6.3.415-mc`.
- `PDFjs/version.json` in the artifact (the `mozillaBase` field), and the browser console line when a document opens, for example `(PDF.js: 6.3.415 [ca483c74c, Mozilla v6.3.289])`.
- The Jira story (a comment with the artifact version, the tag, and the Mozilla base) and the title of the merge PR.

TODO: When `mc-deploy-release` works again, run `mc-tag` at the end of that task.

# ORIGINAL README BELOW
# PDF.js [![CI](https://github.com/mozilla/pdf.js/actions/workflows/ci.yml/badge.svg?query=branch%3Amaster)](https://github.com/mozilla/pdf.js/actions/workflows/ci.yml?query=branch%3Amaster) [![codecov](https://codecov.io/gh/mozilla/pdf.js/branch/master/graph/badge.svg)](https://codecov.io/gh/mozilla/pdf.js) [![Reference images](https://img.shields.io/endpoint?url=https%3A%2F%2Fmozilla.github.io%2Fpdf.js.refs%2Fmakeref-badge.json)](https://github.com/mozilla/pdf.js.refs/commits/main) [![CodSpeed](https://img.shields.io/endpoint?url=https://codspeed.io/badge.json)](https://app.codspeed.io/mozilla/pdf.js?utm_source=badge)

[PDF.js](https://mozilla.github.io/pdf.js/) is a Portable Document Format (PDF) viewer that is built with HTML5.

PDF.js is community-driven and supported by Mozilla. Our goal is to
create a general-purpose, web standards-based platform for parsing and
rendering PDFs.

## Contributing

PDF.js is an open source project and always looking for more contributors. To
get involved, visit:

+ [Issue Reporting Guide](https://github.com/mozilla/pdf.js/blob/master/.github/CONTRIBUTING.md)
+ [Code Contribution Guide](https://github.com/mozilla/pdf.js/wiki/Contributing)
+ [Frequently Asked Questions](https://github.com/mozilla/pdf.js/wiki/Frequently-Asked-Questions)
+ [Good Beginner Bugs](https://github.com/mozilla/pdf.js/issues?q=is%3Aissue%20state%3Aopen%20label%3Agood-beginner-bug)
+ [Projects](https://github.com/mozilla/pdf.js/projects)

Feel free to stop by our [Matrix room](https://chat.mozilla.org/#/room/#pdfjs:mozilla.org) for questions or guidance.

## Getting Started

### Online demo

Please note that the "Modern browsers" version assumes native support for the
latest JavaScript features; please also see [this wiki page](https://github.com/mozilla/pdf.js/wiki/Frequently-Asked-Questions#faq-support).

+ Modern browsers: https://mozilla.github.io/pdf.js/web/viewer.html

+ Older browsers: https://mozilla.github.io/pdf.js/legacy/web/viewer.html

> [!NOTE]
> Open new files via the menu (the ">>" icon) or by dragging and dropping.

### Browser Extensions

#### Firefox

PDF.js is built into version 19+ of Firefox.

#### Chrome

+ The official extension for Chrome can be installed from the [Chrome Web Store](https://chrome.google.com/webstore/detail/pdf-viewer/oemmndcbldboiebfnladdacbdfmadadm).
*This extension is maintained by [@Rob--W](https://github.com/Rob--W).*
+ Build Your Own - Get the code as explained below and issue `npx gulp chromium`. Then open
Chrome, go to `Tools > Extension` and load the (unpackaged) extension from the
directory `build/chromium`.

### PDF debugger

Browse the internal structure of a PDF document with https://mozilla.github.io/pdf.js/internal-viewer/web/debugger.html

## Getting the Code

To get a local copy of the current code, clone it using git:

    $ git clone https://github.com/mozilla/pdf.js.git
    $ cd pdf.js

Next, install Node.js via the [official package](https://nodejs.org) or via
[nvm](https://github.com/creationix/nvm). If everything worked out, install
all dependencies for PDF.js:

    $ npm install

Finally, you need to start a local web server as some browsers do not allow opening
PDF files using a `file://` URL. Run:

    $ npx gulp server

and then you can open:

+ http://localhost:8888/web/viewer.html

Please keep in mind that this assumes the latest version of Mozilla Firefox; refer to [Building PDF.js](https://github.com/mozilla/pdf.js/blob/master/README.md#building-pdfjs) for non-development usage of the PDF.js library.

It is also possible to view all test PDF files on the right side by opening:

+ http://localhost:8888/test/pdfs/?frame

## Building PDF.js

In order to bundle all `src/` files into two production scripts and build the generic
viewer, run:

    $ npx gulp generic

If you need to support older browsers, run:

    $ npx gulp generic-legacy

This will generate `pdf.js` and `pdf.worker.js` in the `build/generic/build/` directory (respectively `build/generic-legacy/build/`).
Both scripts are needed but only `pdf.js` needs to be included since `pdf.worker.js` will
be loaded by `pdf.js`. The PDF.js files are large and should be minified for production.

## Code coverage

We track how much of the code is exercised by the test suite on
[Codecov](https://codecov.io/gh/mozilla/pdf.js) (see the badge at the top of this
file).

### How it is collected

When coverage is enabled, the build instruments the bundled code with
[`babel-plugin-istanbul`](https://github.com/istanbuljs/babel-plugin-istanbul),
which adds counters that record every line, branch and function that runs:

+ For browser-based tests (unit, integration and reference tests) the
  instrumented code runs in the browser, fills a global `window.__coverage__`
  object, and the test runner collects it from each browser session, merges the
  results, and writes the report.
+ For the Node-based unit tests (`unittestcli`) the raw data is written to
  `build/tmp/unittestcli-coverage.json` and turned into a report afterwards.

### Collecting coverage locally

Add the `--coverage` flag to any of the test tasks, for example:

    $ npx gulp unittest --coverage           # browser unit tests
    $ npx gulp unittestcli --coverage        # Node unit tests
    $ npx gulp integrationtest --coverage    # Puppeteer integration tests
    $ npx gulp botbrowsertest --coverage     # reference tests

The following options control the output:

| Option | Description | Default |
| --- | --- | --- |
| `--coverage` | Enable coverage collection. | off |
| `--coverage-output <dir>` | Directory where the report is written. | `build/coverage` |
| `--coverage-formats <list>` | Comma-separated list of formats: `info`, `html`, `json`, `text`, `cobertura`, `clover`. | `info` |
| `--coverage-per-test` | Also build a per-test index (see below). | off |

By default the report is written to `build/coverage` in the `info` format, i.e.
an [LCOV](https://github.com/linux-test-project/lcov) `lcov.info` file (the same
format that is uploaded to Codecov). Use `--coverage-formats html` to get a
browsable HTML report instead, or pass several formats at once, e.g.
`--coverage-formats info,html`.

### Finding which tests cover a given line

`coverage_search` lists the ref tests that exercised a specific source line or
function. It uses the per-test index (`per-test-index.json`) that is rebuilt on
every push to `master` and published to the
[`pdf.js.refs`](https://github.com/mozilla/pdf.js.refs/tree/gh-pages)
repository. The index is downloaded on demand, cached locally, and only
re-downloaded when it has changed, so no local coverage build is required:

    $ npx gulp coverage_search --code="canvas.js::205"
    $ npx gulp coverage_search --code="canvas.js::drawImageAtIntegerCoords"

To run — or regenerate the reference images for — only the ref tests that touch
a given line or function, pass the same `--code` option to a browser test or
`makeref` task:

    $ npx gulp browsertest --code="canvas.js::205"
    $ npx gulp makeref --code="canvas.js::205"

Pass `--no-download` to reuse the locally cached index without contacting the
network. The index can also be built and queried locally (the CI job that
publishes it builds it the same way):

    $ npx gulp botbrowsertest --coverage-per-test
    $ npx gulp coverage_search --code="canvas.js::205" \
        --index=build/coverage/per-test-index.json --no-download

### Continuous integration

On every push and pull request three GitHub Actions workflows collect coverage
and upload it to Codecov, each tagged with its own Codecov *flag* so the test
types can be told apart:

| Workflow | Task | Codecov flag |
| --- | --- | --- |
| `unit_tests.yml` | `unittest` | `unittest` |
| `integration_tests.yml` | `integrationtest` | `integrationtest` |
| `coverage_browser_tests.yml` | `botbrowsertest` | `browsertest` |

## Benchmarks

Run the benchmarks in `test/benchmarks/` locally:

    $ npx gulp benchmark

To compare with `master`:

    $ git checkout master
    $ npx gulp benchmark --output-json build/bench-master.json
    $ git checkout my-branch
    $ npx gulp benchmark --compare build/bench-master.json

## Using PDF.js in a web application

To use PDF.js in a web application you can choose to use a pre-built version of the library
or to build it from source. We supply pre-built versions for usage with NPM under
the `pdfjs-dist` name. For more information and examples please refer to the
[wiki page](https://github.com/mozilla/pdf.js/wiki/Setup-pdf.js-in-a-website) on this subject.

## Including via a CDN

PDF.js is hosted on several free CDNs:
 - https://www.jsdelivr.com/package/npm/pdfjs-dist
 - https://cdnjs.com/libraries/pdf.js
 - https://unpkg.com/pdfjs-dist/

## Learning

You can play with the PDF.js API directly from your browser using the live demos below:

+ [Interactive examples](https://mozilla.github.io/pdf.js/examples/index.html#interactive-examples)

More examples can be found in the [examples folder](https://github.com/mozilla/pdf.js/tree/master/examples/). Some of them are using the pdfjs-dist package, which can be built and installed in this repo directory via `npx gulp dist-install` command.

For an introduction to the PDF.js code, check out the presentation by our
contributor Julian Viereck:

+ https://www.youtube.com/watch?v=Iv15UY-4Fg8

More learning resources can be found at:

+ https://github.com/mozilla/pdf.js/wiki/Additional-Learning-Resources

The API documentation can be found at:

+ https://mozilla.github.io/pdf.js/api/

## Questions

Check out our FAQs and get answers to common questions:

+ https://github.com/mozilla/pdf.js/wiki/Frequently-Asked-Questions

Talk to us on Matrix:

+ https://chat.mozilla.org/#/room/#pdfjs:mozilla.org

File an issue:

+ https://github.com/mozilla/pdf.js/issues/new/choose
