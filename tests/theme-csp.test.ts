import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The CSP forbids inline scripts, so index.html must not contain any.
const html = readFileSync("index.html", "utf8");
assert.ok(html.includes('<script src="/theme-init.js"></script>'));
for (const [, attrs, body] of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
  assert.ok(attrs.includes("src=") && !body.trim(), "inline script would be blocked by CSP");
}
console.log("theme-csp ok");
