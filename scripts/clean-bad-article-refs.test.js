const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { checkUrl, cleanLocale } = require("./clean-bad-article-refs");

test("successful HEAD with no body is a valid response", async (t) => {
  const methods = [];
  t.mock.method(globalThis, "fetch", async (_url, options) => {
    methods.push(options.method);
    return new Response(null, { status: 200, headers: { "content-type": "text/html" } });
  });
  assert.deepEqual(await checkUrl("https://example.org/source"), { ok: true, status: 200 });
  assert.deepEqual(methods, ["HEAD"]);
});

test("remote failures retain the original citations; malformed entries are removed", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "article-refs-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, "en"));
  const file = path.join(dir, "en", "ressources.json");
  const refs = [403, 404, 410, 429, 503, "timeout"].map(status => ({
    url: `https://example.org/${status}`, title: `Source ${status}`
  }));
  fs.writeFileSync(file, JSON.stringify({ Articles: [{ slug: "test", references: [...refs, { url: "not-an-http-url" }] }] }));
  t.mock.method(globalThis, "fetch", async (url) => {
    const status = new URL(url).pathname.slice(1);
    if (status === "timeout") throw new Error("timeout");
    return new Response(null, { status: Number(status) });
  });
  const result = await cleanLocale("en", dir);
  assert.equal(result.removed, 1);
  assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")).Articles[0].references, refs);
});
