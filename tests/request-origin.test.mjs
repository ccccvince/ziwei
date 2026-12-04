import assert from "node:assert/strict";
import test from "node:test";
import {
  isSameOriginRequest,
  requestIsSecure,
  requestPublicOrigin,
} from "../lib/server/request-origin.ts";

test("accepts direct same-origin account requests", () => {
  const request = new Request("https://ziwei.example/api/auth/register", {
    headers: { origin: "https://ziwei.example" },
  });
  assert.equal(isSameOriginRequest(request), true);
  assert.equal(requestIsSecure(request), true);
  assert.equal(requestPublicOrigin(request), "https://ziwei.example");
});

test("recognizes HTTPS account requests behind a reverse proxy", () => {
  const request = new Request("http://app:3000/api/auth/register", {
    headers: {
      origin: "https://ziwei.chanderaskhar.xyz",
      host: "app:3000",
      "x-forwarded-host": "ziwei.chanderaskhar.xyz",
      "x-forwarded-proto": "https",
    },
  });
  assert.equal(isSameOriginRequest(request), true);
  assert.equal(requestIsSecure(request), true);
  assert.equal(requestPublicOrigin(request), "https://ziwei.chanderaskhar.xyz");
});

test("uses Cloudflare visitor metadata when forwarded protocol is absent", () => {
  const request = new Request("http://ziwei.chanderaskhar.xyz/api/auth/register", {
    headers: {
      origin: "https://ziwei.chanderaskhar.xyz",
      "cf-visitor": JSON.stringify({ scheme: "https" }),
    },
  });
  assert.equal(isSameOriginRequest(request), true);
  assert.equal(requestIsSecure(request), true);
});

test("rejects a different origin even when proxy headers are present", () => {
  const request = new Request("http://app:3000/api/auth/register", {
    headers: {
      origin: "https://attacker.example",
      "x-forwarded-host": "ziwei.chanderaskhar.xyz",
      "x-forwarded-proto": "https",
    },
  });
  assert.equal(isSameOriginRequest(request), false);
});
