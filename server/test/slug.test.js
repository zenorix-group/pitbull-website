const test = require("node:test");
const assert = require("node:assert");
const { slugify, assignSlugs } = require("../util/slug");

test("names become readable slugs", () => {
  assert.strictEqual(slugify("  Oil & Gas Boots (S3) "), "oil-and-gas-boots-s3");
});

test("a repeated product name stays unique", () => {
  const slugs = assignSlugs([{ _id: 1, name: "Boot" }, { _id: 2, name: "BOOT" }]).map((item) => item.slug);
  assert.deepStrictEqual(slugs, ["boot", "boot-2"]);
});
