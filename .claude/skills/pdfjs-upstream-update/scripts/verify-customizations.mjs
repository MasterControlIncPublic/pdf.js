// Checks the MC customization registry against the working tree.
//
// Run from the repo root:
//   node .claude/skills/pdfjs-upstream-update/scripts/verify-customizations.mjs
//       [--coverage <upstream-tag>] [--webdriver <site-root>]
//
// Default checks (always run):
//   1. Every "Sentinel: <path> :: <regex>" line matches its file.
//   2. Every registry entry has a sentinel, or "Status: absorbed upstream".
//   7. The MC documentation in this PUBLIC repository has no MasterControl
//      internal details (see PUBLIC_CONTENT_RULES). Keep internal details in the
//      internal guide in the MC site repository.
//
// --coverage <tag>  (run after the merge, with the NEW upstream tag; it compares
//   the working tree with <tag>, so it also works before you commit the merge)
//   3. Every file that differs from <tag> is named in MC-CUSTOMIZATIONS.md.
//      A file that is not named is an unregistered customization.
//   4. Every active entry names at least one file that still differs from <tag>.
//      If not, Mozilla probably absorbed the change. Mark it
//      "Status: absorbed upstream".
//
// --webdriver <site-root>  (or set MC_SITE_PATH)
//   5. Every viewer element id and attribute that the WebDriver page objects
//      use still exists in the viewer.
//   6. Every smoke test exists.
//   The page object locations and the smoke tests are MasterControl-internal.
//   They come from the fenced json block in <site-root>/docs/pdfjs-update.md.
//   The check is skipped if that file is not found.
//
// Exit code 1 if any check fails.
import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";
import { fileURLToPath } from "url";

const here = path.dirname(fileURLToPath(import.meta.url));
const skillDir = path.resolve(here, "..");
const repoRoot = path.resolve(skillDir, "..", "..", "..");
const read = f => fs.readFileSync(f, "utf8");
const args = process.argv.slice(2);
const argValue = name => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

// Files that differ from upstream on purpose and are not "customizations".
const COVERAGE_IGNORE = [
  /^README\.md$/,
  /^MC-CUSTOMIZATIONS\.md$/,
  /^package-lock\.json$/,
  /^\.claude\//,
  /^\.idea\//,
];

// Patterns that must not appear in the public MC documentation.
const PUBLIC_CONTENT_RULES = [
  [/atlassian\.net/i, "internal wiki or issue tracker address"],
  [/jfrog/i, "internal artifact repository host"],
  [/\/pages\/\d{6,}|page ID\s*\d{6,}/i, "internal wiki page ID"],
  [/trigger pipeline|pr-head/i, "internal pipeline detail"],
  [/\b[A-Za-z]:\\mc\\|sites[\\/]\d{5}/i, "local MC path or site number"],
  [/\b[Ss]-\d{5}\b/, "internal test ID"],
  [/@mastercontrol\.com/i, "internal email address"],
  [/MasterControlInc\//, "private repository link"],
];

let failures = 0;
const fail = msg => {
  failures++;
  console.log(`FAIL ${msg}`);
};

// ---- Parse the registry -------------------------------------------------
const registryPath = path.join(repoRoot, "MC-CUSTOMIZATIONS.md");
const registryText = read(registryPath);
const entries = [];
for (const block of registryText.split(/^(?=### MC-)/m).slice(1)) {
  const id = /^### (MC-[A-Z]+-\d+)/.exec(block)[1];
  const sentinels = [...block.matchAll(/^- Sentinel:\s+(\S+)\s+::\s+(.+)$/gm)];
  const absorbed = /^- Status:.*absorbed upstream/im.test(block);
  const filesLine = /^- Files:([\s\S]*?)(?=^- |\n\n|^---)/m.exec(block)?.[1] ?? "";
  const files = new Set(
    [...filesLine.matchAll(/`([\w./-]+\.\w+)`/g)].map(m => m[1])
  );
  for (const s of sentinels) {
    files.add(s[1]);
  }
  entries.push({ id, sentinels, absorbed, files });
}

// ---- 1 and 2: sentinels -------------------------------------------------
let total = 0;
for (const registryFile of [registryPath]) {
  let entry = "(none)";
  for (const line of read(registryFile).split("\n")) {
    const heading = /^###\s+(MC-[A-Z]+-\d+)/.exec(line);
    if (heading) {
      entry = heading[1];
      continue;
    }
    const m = /^- Sentinel:\s+(\S+)\s+::\s+(.+)$/.exec(line);
    if (!m) {
      continue;
    }
    total++;
    const [, file, pattern] = m;
    const full = path.join(repoRoot, file);
    if (!fs.existsSync(full)) {
      fail(`[${entry}] ${file} (file missing)`);
      continue;
    }
    try {
      if (!new RegExp(pattern).test(read(full))) {
        fail(`[${entry}] ${file} :: ${pattern} (pattern not found)`);
      }
    } catch (ex) {
      fail(`[${entry}] ${file} :: bad regex: ${ex.message}`);
    }
  }
}
console.log(`Sentinels checked: ${total}.`);
for (const e of entries) {
  if (!e.absorbed && e.sentinels.length === 0) {
    fail(`[${e.id}] has no sentinel and is not marked "absorbed upstream"`);
  }
}

// ---- 7: no internal details in the public MC documentation -------------
{
  const publicFiles = [
    path.join(repoRoot, "README.md"),
    registryPath,
  ];
  const walkDocs = dir => {
    for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, d.name);
      if (d.isDirectory()) {
        walkDocs(full);
      } else if (full !== fileURLToPath(import.meta.url)) {
        publicFiles.push(full);
      }
    }
  };
  walkDocs(skillDir);
  for (const file of publicFiles) {
    const lines = read(file).split("\n");
    lines.forEach((line, i) => {
      for (const [re, why] of PUBLIC_CONTENT_RULES) {
        if (re.test(line)) {
          fail(
            `[public-content] ${path.relative(repoRoot, file)}:${i + 1} ${why}`
          );
        }
      }
    });
  }
  console.log(`Public content checked in ${publicFiles.length} file(s).`);
}

// ---- 3 and 4: coverage --------------------------------------------------
const tag = argValue("--coverage");
if (tag) {
  const diffFiles = execFileSync("git", ["diff", "--name-only", tag], {
    cwd: repoRoot,
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean);
  const mcFiles = diffFiles.filter(f => !COVERAGE_IGNORE.some(r => r.test(f)));
  for (const f of mcFiles) {
    if (!registryText.includes(f)) {
      fail(`[coverage] ${f} differs from ${tag} but no registry entry names it`);
    }
  }
  for (const e of entries) {
    if (e.absorbed) {
      continue;
    }
    if (![...e.files].some(f => diffFiles.includes(f))) {
      fail(
        `[coverage] ${e.id}: none of its files differ from ${tag}. ` +
          `Mozilla may have absorbed it. Check, then mark it absorbed.`
      );
    }
  }
  console.log(
    `Coverage: ${mcFiles.length} MC file(s) differ from ${tag}, ${entries.length} entries.`
  );
  console.log(
    "Reminder: coverage works per file. Also review the diff hunk by hunk " +
      "(see SKILL.md phase 6)."
  );
}

// ---- 5 and 6: WebDriver page objects ------------------------------------
// The locations come from the internal guide data in the MC site repository.
const INTERNAL_GUIDE = "docs/pdfjs-update.md";
function readGuideData(guidePath) {
  // The data is the fenced json block that has a "pageObjectsDir" key.
  const text = read(guidePath).replace(/\r\n/g, "\n");
  for (const m of text.matchAll(/```json\n([\s\S]*?)\n```/g)) {
    if (m[1].includes('"pageObjectsDir"')) {
      return JSON.parse(m[1]);
    }
  }
  return undefined;
}
const site = argValue("--webdriver") ?? process.env.MC_SITE_PATH;
if (args.includes("--webdriver") || (site && !tag)) {
  const guidePath = site ? path.join(site, INTERNAL_GUIDE) : undefined;
  if (site) {
    // Show which site is used, so that the user can see if it is the right one.
    const gitOut = a => {
      try {
        return execFileSync("git", ["-C", site, ...a], { encoding: "utf8" }).trim();
      } catch {
        return "unknown";
      }
    };
    const versionFile = path.join(site, "mastercontrol.version");
    const siteVersion = fs.existsSync(versionFile)
      ? read(versionFile).trim()
      : "not found";
    console.log(
      `Site: ${site} (branch ${gitOut(["branch", "--show-current"])}, ` +
        `mastercontrol.version ${siteVersion}). Check that this is the site you want.`
    );
  }
  if (!site) {
    console.log("SKIP WebDriver checks: no site given and MC_SITE_PATH is not set.");
  } else if (!fs.existsSync(guidePath)) {
    console.log(`SKIP WebDriver checks: ${guidePath} not found.`);
  } else if (!readGuideData(guidePath)) {
    console.log(`SKIP WebDriver checks: no data block in ${guidePath}.`);
  } else {
    const cfg = readGuideData(guidePath);
    const pagesDir = path.join(site, cfg.pageObjectsDir);
    const viewerHtml = read(path.join(repoRoot, "web/viewer.html"));
    const webJs = fs
      .readdirSync(path.join(repoRoot, "web"))
      .filter(f => f.endsWith(".js"))
      .map(f => read(path.join(repoRoot, "web", f)))
      .join("\n");
    const ftlPath = path.join(repoRoot, "l10n/en-US/viewer.ftl");
    const viewerText = webJs + (fs.existsSync(ftlPath) ? read(ftlPath) : "");
    let ids = 0;
    let values = 0;
    for (const file of cfg.pageObjects) {
      const full = path.join(pagesDir, file);
      if (!fs.existsSync(full)) {
        fail(`[webdriver] page object missing: ${full}`);
        continue;
      }
      const src = read(full);
      // A page object can mix pdf.js locators (which take a `frame` argument)
      // and host-page locators. Use the locators with a frame argument if the
      // file has any. Otherwise use all locators.
      const hasFrame = /\bid\("[\w-]+",\s*frame\)/.test(src);
      const re = hasFrame
        ? /\bid\("([\w-]+)",\s*frame\)/g
        : /\bid\("([\w-]+)"\)/g;
      for (const m of src.matchAll(re)) {
        ids++;
        if (!viewerHtml.includes(`id="${m[1]}"`)) {
          fail(
            `[webdriver] ${file} uses viewer id "${m[1]}" but web/viewer.html has no such id`
          );
        }
      }
      for (const m of src.matchAll(/attribute\(\s*['"](data-[\w-]+)['"]\s*\)/g)) {
        if (!webJs.includes(m[1])) {
          fail(`[webdriver] ${file} reads attribute "${m[1]}" that web/*.js never sets`);
        }
      }
      // Values that the page object compares with an attribute value (best
      // effort): tokens in `include?('x')` and `== 'x'` on lines that mention
      // l10n or status. The value must still exist in the viewer source.
      const valueRe = /(?:include\?\(|==\s*)['"]([\w-]+)['"]/g;
      src.split("\n").forEach((line, i) => {
        if (!/l10n|status/i.test(line)) {
          return;
        }
        for (const m of line.matchAll(valueRe)) {
          values++;
          if (!viewerText.includes(m[1])) {
            fail(
              `[webdriver] ${file}:${i + 1} compares an attribute with "${m[1]}" ` +
                "but the viewer source (web/*.js, l10n/en-US/viewer.ftl) has no such value"
            );
          }
        }
      });
    }
    console.log(
      `WebDriver (static): ${ids} viewer id(s) checked against web/viewer.html, ` +
        `${values} attribute value(s) checked against the viewer source.`
    );
    console.log(
      "These checks are early warnings. They do not prove that the tests pass."
    );
    const testsRoot = path.join(site, cfg.testsRoot);
    const allTests = [];
    const walk = dir => {
      for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
        if (d.name === "node_modules" || d.name === ".git") {
          continue;
        }
        const p = path.join(dir, d.name);
        if (d.isDirectory()) {
          walk(p);
        } else if (d.name.endsWith(".rb")) {
          allTests.push(d.name.toLowerCase());
        }
      }
    };
    if (fs.existsSync(testsRoot)) {
      walk(testsRoot);
    } else {
      fail(`[webdriver] tests folder missing: ${testsRoot}`);
    }
    for (const t of cfg.smoke ?? []) {
      if (!allTests.includes(`${String(t).toLowerCase()}.rb`)) {
        fail(`[webdriver] smoke test "${t}" not found under ${testsRoot}`);
      }
    }
  }
}

console.log(failures ? `${failures} failure(s).` : "All checks passed.");
process.exit(failures ? 1 : 0);
