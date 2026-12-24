import assert from "node:assert/strict";
import { validatePin } from "../src/api/pin";

assert.equal(validatePin({ pin: "4826", confirmPin: "4826" }), null);
assert.match(validatePin({ pin: "48", confirmPin: "48" })!, /4 digits/);
assert.match(validatePin({ pin: "48a6", confirmPin: "48a6" })!, /4 digits/);
assert.match(validatePin({ pin: "1111", confirmPin: "1111" })!, /easy/);
assert.match(validatePin({ pin: "1234", confirmPin: "1234" })!, /easy/);
assert.match(validatePin({ pin: "4826", confirmPin: "4827" })!, /match/);
console.log("pin ok");
