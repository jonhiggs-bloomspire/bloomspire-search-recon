const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const IPV4 = /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\b/;

function walkMarkdown(dir) {
  const found = [];
  fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      found.push(...walkMarkdown(full));
      return;
    }
    if (entry.isFile() && entry.name.endsWith(".md")) {
      found.push(full);
    }
  });
  return found;
}

function repoRelative(file) {
  return path.relative(ROOT, file).split(path.sep).join("/");
}

function docFilesRecursive() {
  return [path.join(ROOT, "README.md"), ...walkMarkdown(path.join(ROOT, "docs"))].sort();
}

function topLevelDocFiles() {
  const docsDir = path.join(ROOT, "docs");
  const names = fs.readdirSync(docsDir).filter((name) => name.endsWith(".md"));
  return [path.join(ROOT, "README.md"), ...names.map((name) => path.join(docsDir, name))].sort();
}

function stripFencedCode(text) {
  return text.replace(/```[\s\S]*?```/g, "");
}

function markdownDestinations(text) {
  const source = stripFencedCode(text);
  const dests = [];
  const inline = /!?\[[^\]]*\]\(([^)]+)\)/g;
  let match = inline.exec(source);
  while (match) {
    dests.push(match[1].trim());
    match = inline.exec(source);
  }
  const refs = /^ {0,3}\[([^\]]+)\]:\s+(\S+)/gm;
  match = refs.exec(source);
  while (match) {
    dests.push(match[2].trim());
    match = refs.exec(source);
  }
  return dests;
}

function relativeFilePath(raw) {
  let dest = raw.trim();
  if (dest.startsWith("<") && dest.endsWith(">")) {
    dest = dest.slice(1, -1).trim();
  } else {
    dest = dest.split(/\s+/)[0];
  }
  if (!dest || dest.startsWith("#") || dest.startsWith("//")) {
    return null;
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(dest)) {
    return null;
  }
  const pathPart = dest.split("#")[0].split("?")[0];
  if (!pathPart) {
    return null;
  }
  try {
    return decodeURIComponent(pathPart);
  } catch (unused) {
    return pathPart;
  }
}

test("docs contain no IPv4 addresses or real /p passwords", () => {
  const files = docFilesRecursive();
  const rels = files.map(repoRelative);
  expect(rels).toEqual(
    expect.arrayContaining(["README.md", "docs/SIEBEL_SETUP.md", "docs/DEPLOYMENT.md"])
  );
  files.forEach((file) => {
    const text = fs.readFileSync(file, "utf8");
    expect(text).not.toMatch(IPV4);
    const passwordArgs = text.match(/\/p\s+\S+/g) || [];
    passwordArgs.forEach((arg) => {
      expect(arg).toMatch(/^\/p\s+<[^>]+>$/);
    });
  });
});

test("relative markdown links in README and docs point at files", () => {
  const missing = [];
  let checked = 0;
  topLevelDocFiles().forEach((file) => {
    const text = fs.readFileSync(file, "utf8");
    const dir = path.dirname(file);
    markdownDestinations(text).forEach((raw) => {
      const rel = relativeFilePath(raw);
      if (!rel) {
        return;
      }
      checked += 1;
      const target = path.resolve(dir, rel);
      if (!fs.existsSync(target) || !fs.statSync(target).isFile()) {
        missing.push(`${repoRelative(file)} -> ${raw}`);
      }
    });
  });
  expect(checked).toBeGreaterThan(0);
  expect(missing).toEqual([]);
});

test("frontend deploy names the Siebel user and keeps the password a placeholder", () => {
  const deploy = fs.readFileSync(path.join(ROOT, "docs/FRONTEND_DEPLOY.md"), "utf8");
  const readme = fs.readFileSync(path.join(ROOT, "README.md"), "utf8");
  const checklist = fs.readFileSync(path.join(ROOT, "docs/DEPLOYMENT.md"), "utf8");
  const smoke = fs.readFileSync(path.join(ROOT, "docs/SMOKE_TEST.md"), "utf8");

  expect(deploy).toContain("BSPRE_SIEBEL_USERNAME");
  expect(deploy).toContain("## Build with Siebel credentials");
  expect(deploy).toContain("BSPRE_SIEBEL_PASSWORD=<sadmin-pwd>");

  [deploy, readme, checklist].forEach((text) => {
    expect(text).not.toContain("\u2014");
    const assignments = text.match(/BSPRE_SIEBEL_PASSWORD=[^\s`]+/g) || [];
    expect(assignments.length).toBeGreaterThan(0);
    assignments.forEach((assignment) => {
      expect(assignment).toMatch(/^BSPRE_SIEBEL_PASSWORD=<[^>]+>$/);
    });
  });
  expect(smoke).not.toContain("\u2014");

  expect(readme).toContain("docs/FRONTEND_DEPLOY.md#build-with-siebel-credentials");
  expect(checklist).toContain("FRONTEND_DEPLOY.md#build-with-siebel-credentials");
  expect(smoke).toMatch(/Authorization:\s*Basic/);
  expect(smoke).toContain("403");
});
