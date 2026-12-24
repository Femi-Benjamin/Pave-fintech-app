import assert from "node:assert/strict";
import { validatePin } from "../src/api/pin";
import { needsPin, withPin, registerPinAsker } from "../src/lib/pinGate";

assert.equal(validatePin({ pin: "4826", confirmPin: "4826" }), null);
assert.match(validatePin({ pin: "48", confirmPin: "48" })!, /4 digits/);
assert.match(validatePin({ pin: "48a6", confirmPin: "48a6" })!, /4 digits/);
assert.match(validatePin({ pin: "1111", confirmPin: "1111" })!, /easy/);
assert.match(validatePin({ pin: "1234", confirmPin: "1234" })!, /easy/);
assert.match(validatePin({ pin: "4826", confirmPin: "4827" })!, /match/);
assert.match(validatePin({ pin: "4826", confirmPin: "4826" }, "update")!, /current/);
assert.match(validatePin({ oldPin: "4826", pin: "4826", confirmPin: "4826" }, "update")!, /different/);
assert.equal(validatePin({ oldPin: "1357", pin: "4826", confirmPin: "4826" }, "update"), null);

for (const [method, url] of [
  ["post", "/api/v1/bills/buy-airtime"],
  ["post", "/api/v1/bills/buy-data"],
  ["post", "/api/v1/bills/buy-tv-subscription"],
  ["post", "/api/v1/bills/buy-electric-energy"],
  ["post", "/api/v1/saving/withdraw-contribution/s1"],
  ["post", "/api/v1/contribution/savings/s1/contributions"],
  ["post", "/api/v1/group-saving/contribute/g1"],
  ["post", "/api/v1/group-saving/withdraw-contribute/g1"],
  ["post", "/api/v1/product/create-purchase/p1"],
  ["put", "/api/v1/product/continue-installment-purchased/p1"],
]) assert.ok(needsPin(method, url), url);
assert.ok(!needsPin("get", "/api/v1/contribution/savings/s1/contributions"));
assert.ok(!needsPin("post", "/api/v1/auth/login"));

(async () => {
  await assert.rejects(withPin({ amount: 100 }), /cancelled/);
  registerPinAsker(async () => "4826");
  assert.deepEqual(await withPin({ amount: 100 }), { amount: 100, pin: "4826" });
  console.log("pin ok");
})();
