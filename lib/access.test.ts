import { test } from "node:test";
import assert from "node:assert/strict";
import { emailStanding, inviteTokenIn } from "./access.ts";

test("a verified UChicago email is a member; any other verified email is a guest", () => {
  assert.equal(emailStanding("alex@uchicago.edu", true, "uchicago.edu"), "member");
  assert.equal(emailStanding("Alex@UChicago.EDU", true, "uchicago.edu"), "member");
  assert.equal(emailStanding("sam@gmail.com", true, "uchicago.edu"), "guest");
});

test("an unverified or missing email gets nothing", () => {
  assert.equal(emailStanding("alex@uchicago.edu", false, "uchicago.edu"), "none");
  assert.equal(emailStanding("sam@gmail.com", false, "uchicago.edu"), "none");
  assert.equal(emailStanding(null, true, "uchicago.edu"), "none");
  assert.equal(emailStanding("", true, "uchicago.edu"), "none");
  assert.equal(emailStanding("no-at-sign", true, "uchicago.edu"), "none");
});

test("only the exact domain makes a member: look-alikes are guests", () => {
  // The old check was "ends with @uchicago.edu"; these must never count as UChicago.
  assert.equal(emailStanding("alex@notuchicago.edu", true, "uchicago.edu"), "guest");
  assert.equal(emailStanding("alex@uchicago.edu.evil.com", true, "uchicago.edu"), "guest");
  assert.equal(emailStanding("alex@mail.uchicago.edu", true, "uchicago.edu"), "guest");
  assert.equal(emailStanding("uchicago.edu@gmail.com", true, "uchicago.edu"), "guest");
  // Two @ signs: the domain is what follows the last one.
  assert.equal(emailStanding("a@uchicago.edu@gmail.com", true, "uchicago.edu"), "guest");
});

test("an invite token is read only from an invite path", () => {
  assert.equal(inviteTokenIn("/i/abcDEF123_-xyz"), "abcDEF123_-xyz");
  assert.equal(inviteTokenIn("/i/short"), null);
  assert.equal(inviteTokenIn("/i/abcDEF123_-xyz/extra"), null);
  assert.equal(inviteTokenIn("/i/abcDEF123_-xyz?x=1"), null);
  assert.equal(inviteTokenIn("/home"), null);
  assert.equal(inviteTokenIn("//evil.com/i/abcDEF123_-xyz"), null);
  assert.equal(inviteTokenIn(null), null);
});
