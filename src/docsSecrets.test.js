const fs = require("fs");
const path = require("path");

const DOC_FILES = ["docs/SIEBEL_SETUP.md", "README.md"];

const IPV4 = /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\b/;

test("setup docs contain no IPv4 addresses or real /p passwords", () => {
  DOC_FILES.forEach((rel) => {
    const text = fs.readFileSync(path.join(__dirname, "..", rel), "utf8");
    expect(text).not.toMatch(IPV4);
    const passwordArgs = text.match(/\/p\s+\S+/g) || [];
    passwordArgs.forEach((arg) => {
      expect(arg).toMatch(/^\/p\s+<[^>]+>$/);
    });
  });
});
