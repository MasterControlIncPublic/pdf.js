// Checks the MC customization registry against the working tree.
//
// Run from the repo root:
//   node .claude/skills/pdfjs-upstream-update/scripts/verify-customizations.mjs
//       [--coverage <upstream-tag>] [--webdriver <site-root>]
//
// Default checks (always run):
//   1. Every "Sentinel: <path> :: <regex>" line matches its file.
//   2. Every registry entry has a sentinel, or "Status: absorbed upstream".
//
// --coverage <tag>  (run after the merge, with the NEW upstream tag; it compares
//   the working tree with <tag>, so it also works before you commit the merge)
//   3. Every file that differs from <tag> is named in customizations.md.
//      A file that is not named is an unregistered customization.
//   4. Every active entry names at least one file that still differs from <tag>.
//      If not, Mozilla probably absorbed the change. Mark it
//      "Status: absorbed upstream".
//
// --webdriver <site-root>  (or set MC_MASTER_SITE)
//   5. Every viewer element id and attribute that the WebDriver page objects
//      use still exists in the viewer.
//   6. Every test in the "Smoke:" line of webdriver-contract.md exists.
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
  /^package-lock\.json$/,
  /^\.claude\//,
  /^\.idea\//,
];

let failures = 0;
const fail = msg => {
  failures++;
  console.log(`FAIL ${msg}`);
};

// ---- Parse the registry -------------------------------------------------
const registryText = read(path.join(skillDir, "customizations.md"));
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
for (const name of ["customizations.md", "webdriver-contract.md"]) {
  let entry = "(none)";
  for (const line of read(path.join(skillDir, name)).split("\n")) {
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
const site = argValue("--webdriver") ?? process.env.MC_MASTER_SITE;
if (args.includes("--webdriver") || (site && !tag)) {
  if (!site) {
    console.log("SKIP WebDriver checks: no site given and MC_MASTER_SITE is not set.");
  } else {
    const pagesDir = path.join(
      site,
      "services/presentation/tests/gems/mastercontrol/lib/mastercontrol/pages"
    );
    const viewerHtml = read(path.join(repoRoot, "web/viewer.html"));
    const webJs = fs
      .readdirSync(path.join(repoRoot, "web"))
      .filter(f => f.endsWith(".js"))
      .map(f => read(path.join(repoRoot, "web", f)))
      .join("\n");
    let ids = 0;
    for (const file of ["pdf_viewer.rb", "inline_pdf_viewer.rb"]) {
      const full = path.join(pagesDir, file);
      if (!fs.existsSync(full)) {
        fail(`[webdriver] page object missing: ${full}`);
        continue;
      }
      const src = read(full);
      // In pdf_viewer.rb only locators that take the frame argument belong to
      // the pdf.js viewer. The other locators belong to the MC page.
      const re =
        file === "pdf_viewer.rb"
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
    }
    console.log(`WebDriver: ${ids} viewer id(s) checked against web/viewer.html.`);
    const smoke = /^Smoke:\s*(.+)$/m.exec(read(path.join(skillDir, "webdriver-contract.md")));
    const testsRoot = path.join(site, "services/presentation/tests/gems");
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
    walk(testsRoot);
    for (const t of (smoke?.[1] ?? "").split(",").map(s => s.trim()).filter(Boolean)) {
      if (!allTests.includes(`${t.toLowerCase()}.rb`)) {
        fail(`[webdriver] smoke test "${t}" not found under ${testsRoot}`);
      }
    }
  }
}

console.log(failures ? `${failures} failure(s).` : "All checks passed.");
process.exit(failures ? 1 : 0);
