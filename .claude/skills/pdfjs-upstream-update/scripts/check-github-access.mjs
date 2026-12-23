// Checks that this working copy can read and write the pdf.js fork on GitHub.
//
// The fork is in the MasterControlIncPublic organization. A GitHub Enterprise
// Managed User account (the normal MasterControl work account) cannot access it.
// You need a second GitHub account that is a member of that organization, and an
// SSH host alias that uses the key of that account. See README.md, section
// "Access to this repository".
//
// Usage (from the repository root):
//   node .claude/skills/pdfjs-upstream-update/scripts/check-github-access.mjs
//
// The script only reads. It does not change any file or setting, and it does not
// read your SSH keys or your SSH config file. It asks ssh for the effective
// settings (`ssh -G`). The write check is a `git push --dry-run`, which sends
// nothing.
// Exit code 1 if a required check fails. Warnings do not change the exit code.
import { spawnSync } from "child_process";

const EXPECTED_OWNER = "mastercontrolincpublic";
const results = [];
let failed = false;

function run(cmd, args, timeoutMs = 20000) {
  const r = spawnSync(cmd, args, { encoding: "utf8", timeout: timeoutMs });
  return {
    ok: r.status === 0,
    out: `${r.stdout ?? ""}${r.stderr ?? ""}`.trim(),
    missing: r.error?.code === "ENOENT",
  };
}
const report = (level, title, detail, fix) => {
  results.push({ level, title, detail, fix });
  if (level === "FAIL") {
    failed = true;
  }
};

// 1. The origin remote.
const origin = run("git", ["remote", "get-url", "origin"]);
if (!origin.ok) {
  report(
    "FAIL",
    "No `origin` remote",
    origin.out,
    "Clone the fork, or run: git remote add origin git@<host-alias>:MasterControlIncPublic/pdf.js.git"
  );
  finish();
}
const url = origin.out;
const m =
  /^(?:ssh:\/\/)?(?:[\w.-]+@)?([\w.-]+)[:/]([\w.-]+)\/([\w.-]+?)(?:\.git)?$/.exec(url) ??
  /^https:\/\/([\w.-]+)\/([\w.-]+)\/([\w.-]+?)(?:\.git)?$/.exec(url);
if (!m) {
  report("FAIL", "Cannot read the `origin` URL", url, "Use an SSH URL like git@github.com-mcPublic:MasterControlIncPublic/pdf.js.git");
  finish();
}
const [, host, owner, repo] = m;
if (owner.toLowerCase() !== EXPECTED_OWNER) {
  report(
    "WARN",
    `The origin owner is "${owner}"`,
    `Expected the organization MasterControlIncPublic. Origin: ${url}`,
    "Check that origin is the pdf.js fork and not Mozilla's repository or a private repository."
  );
} else {
  report("PASS", `Origin is ${owner}/${repo}`, url);
}

// 2. The SSH host and the key it uses (effective settings only).
if (url.startsWith("https://")) {
  report(
    "WARN",
    "Origin uses HTTPS",
    url,
    "Pushing over HTTPS needs a credential for the second GitHub account. SSH with a host alias is the supported setup."
  );
} else if (host === "github.com") {
  report(
    "WARN",
    "Origin uses the plain host github.com (no host alias)",
    "The default SSH key is used. If that key belongs to your MasterControl Enterprise Managed User account, access to this repository fails.",
    "Set up a host alias for the second account (README, \"Access to this repository\") and run: git remote set-url origin git@<host-alias>:MasterControlIncPublic/pdf.js.git"
  );
} else {
  const g = run("ssh", ["-G", host]);
  if (g.missing) {
    report("FAIL", "ssh is not installed or not on the PATH", "", "Install OpenSSH.");
  } else {
    const get = k => g.out.split("\n").find(l => l.startsWith(`${k} `))?.slice(k.length + 1);
    const realHost = get("hostname");
    const ids = g.out
      .split("\n")
      .filter(l => l.startsWith("identityfile "))
      .map(l => l.slice(13));
    const only = get("identitiesonly");
    if (realHost !== "github.com") {
      report(
        "FAIL",
        `The host alias "${host}" does not point to github.com`,
        `ssh resolves it to "${realHost}".`,
        "Add a Host block to your SSH config with HostName github.com (README, \"Access to this repository\")."
      );
    } else {
      report("PASS", `Host alias "${host}" points to github.com`, `Key file(s): ${ids.join(", ")}`);
      if (only !== "yes") {
        report(
          "WARN",
          "IdentitiesOnly is not set for this alias",
          "ssh may offer other keys (such as your work account key) before the right key.",
          "Add `IdentitiesOnly yes` to the Host block."
        );
      }
    }
  }
}

// 3. Which GitHub account does this SSH connection use?
let who;
if (!url.startsWith("https://")) {
  const t = run("ssh", ["-T", "-o", "BatchMode=yes", "-o", "ConnectTimeout=10", `git@${host}`]);
  who = /Hi ([\w-]+)!/.exec(t.out)?.[1];
  if (who) {
    report("PASS", `SSH authenticates as the GitHub account "${who}"`, "", undefined);
    report(
      "INFO",
      "Check that this is the second account (the one in the MasterControlIncPublic organization)",
      "If it is your MasterControl Enterprise Managed User account, the checks below fail."
    );
  } else {
    report(
      "FAIL",
      "SSH authentication to GitHub failed",
      t.out.split("\n").slice(-2).join(" "),
      "Add the public key to the second GitHub account (Settings > SSH and GPG keys) and check the Host block."
    );
  }
}

// 4. Read access.
const ls = run("git", ["ls-remote", "--heads", "origin", "mc-master"], 40000);
if (ls.ok && ls.out) {
  report("PASS", "Read access works (git ls-remote)", "");
} else {
  report(
    "FAIL",
    "Cannot read the repository",
    ls.out.split("\n").slice(-2).join(" ") || "Empty answer.",
    "The account that SSH uses is probably not in the MasterControlIncPublic organization, or it has no access to pdf.js. Ask an owner of the organization to add it."
  );
}

// 5. Write access (sends nothing).
if (ls.ok) {
  const p = run(
    "git",
    ["push", "--dry-run", "origin", "HEAD:refs/heads/mc-access-check"],
    40000
  );
  if (p.ok) {
    report("PASS", "Write access works (git push --dry-run)", "");
  } else {
    report(
      "FAIL",
      "Cannot push to the repository",
      p.out.split("\n").slice(-2).join(" "),
      "The account can read but not write. Ask an owner of the organization for write access to pdf.js."
    );
  }
}

// 6. The GitHub CLI (needed only to open or read PRs from the terminal).
const gh = run("gh", ["--version"]);
if (gh.missing) {
  report(
    "INFO",
    "The GitHub CLI (gh) is not installed",
    "It is optional. You can open pull requests in a browser that is signed in to the second account."
  );
} else {
  const api = run("gh", ["api", `repos/${owner}/${repo}`, "--jq", ".permissions.push"], 40000);
  if (api.ok && api.out === "true") {
    report("PASS", "gh can push to the repository (the active gh account has write access)", "");
  } else if (api.ok && api.out === "false") {
    report(
      "WARN",
      "gh can read the repository but cannot write to it",
      "The active gh account is probably your MasterControl Enterprise Managed User account (it can see a public repository, but not push to it).",
      "Run `gh auth login` with the second account, then `gh auth switch`. Or open pull requests in a browser that is signed in to the second account."
    );
  } else if (/Enterprise Managed User/i.test(api.out)) {
    report(
      "WARN",
      "gh is signed in with a managed account that cannot access this organization",
      "Your gh login is the MasterControl Enterprise Managed User account.",
      "Run `gh auth login` with the second account, then `gh auth switch`. Or open pull requests in a browser that is signed in to the second account."
    );
  } else {
    report(
      "WARN",
      "gh cannot see write access to this repository",
      api.out.split("\n").slice(-1)[0],
      "Run `gh auth status`. Use `gh auth login` and `gh auth switch` for the second account, or use a browser."
    );
  }
}

// 7. The identity that new commits get (the public repository shows it).
const name = run("git", ["config", "user.name"]).out;
const email = run("git", ["config", "user.email"]).out;
report(
  "INFO",
  `New commits are authored as: ${name || "(no name)"} <${email || "(no email)"}>`,
  "A public repository shows this name and email in the history.",
);
report("INFO", "Set it for this repository only if it is wrong", "git config user.name \"...\"; git config user.email \"...\"");

finish();

function finish() {
  const icon = { PASS: "PASS", WARN: "WARN", FAIL: "FAIL", INFO: "INFO" };
  for (const r of results) {
    console.log(`${icon[r.level]}  ${r.title}`);
    if (r.detail) {
      console.log(`      ${r.detail}`);
    }
    if (r.fix && r.level !== "PASS") {
      console.log(`      What to do: ${r.fix}`);
    }
  }
  console.log(
    failed
      ? "\nResult: NOT READY. Fix the FAIL items above (README, \"Access to this repository\")."
      : "\nResult: READY. Git can read and write the fork."
  );
  process.exit(failed ? 1 : 0);
}
