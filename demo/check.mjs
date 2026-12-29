import { JSDOM } from "jsdom";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const { window } = new JSDOM(readFileSync("Carcara-Ficha.html", "utf8"), {
  runScripts: "dangerously",
  pretendToBeVisual: true,
});
window.HTMLElement.prototype.scrollIntoView = () => {};
const wait = () => new Promise((r) => setTimeout(r, 40));
await wait();
const q = (k) => window.document.querySelector(k);
async function click(el) {
  assert(el);
  el.click();
  await wait();
}
for (const b of window.document.querySelectorAll("nav button")) {
  await click(b);
  assert(q(".cr-panel"));
  console.log(b.textContent);
}
await click(q(".cr-actions button:last-child"));
await click(q(".cr-row"));
assert(!q("nav").textContent.includes("Saúde"));
await click(q(".cr-top button"));
assert(q("nav").textContent.includes("Saúde"));
window.close();
