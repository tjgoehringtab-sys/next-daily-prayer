#!/usr/bin/env node
/*
  Content check for NEXT Daily Prayer.
  Run from the site folder:   node tools/check-content.js

  - Confirms every day has a theme, Scripture, reflection, prayer and prompt
  - Confirms days are numbered 1, 2, 3 … with no gaps or repeats
  - Lists any Scripture still marked as a placeholder
  - Prints the schedule with dates
  - Checks the NIV quotation limits: no more than 500 verses, and Scripture
    must stay under 25% of the site's total text
*/
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const ctx = { window: {}, console };
vm.createContext(ctx);
for (const f of ["content/config.js", "content/devotionals.js", "content/messages.js"]) {
  vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), ctx, { filename: f });
}
const cfg = ctx.window.NEXT_CONFIG || {};
const days = ctx.window.NEXT_DEVOTIONALS || [];
const msgs = ctx.window.NEXT_MESSAGES || {};

let problems = 0;
const fail = (m) => { problems++; console.log("  ✗ " + m); };
const words = (s) => (String(s).match(/[A-Za-z0-9’']+/g) || []).length;

console.log("\nDevotionals: " + days.length);
const seen = new Set();
days.forEach((d, i) => {
  const at = "Entry " + (i + 1) + (d && d.day ? " (day " + d.day + ")" : "");
  if (!d || !Number.isInteger(d.day)) return fail(at + ": day must be a whole number");
  if (d.day !== i + 1) fail(at + ": expected day " + (i + 1));
  if (seen.has(d.day)) fail(at + ": day number used twice");
  seen.add(d.day);
  if (!d.theme) fail(at + ": missing theme");
  if (!d.scripture || !d.scripture.reference || !d.scripture.text) fail(at + ": missing scripture");
  if (d.scripture && d.scripture.placeholder) fail(at + ": Scripture is still a draft placeholder");
  if (!d.reflection || !d.reflection.length) fail(at + ": missing reflection");
  if (!d.prayer) fail(at + ": missing prayer");
  if (!d.practice && !d.prompt) fail(at + ": missing practice");
  const t = d.scripture ? d.scripture.text : "";
  const quotes = (t.match(/“/g) || []).length - (t.match(/”/g) || []).length;
  if (quotes !== 0) fail(at + ": unbalanced quotation marks in Scripture");
  if (/[“”]/.test(t) === false && /"/.test(t)) fail(at + ": use curly quotes “ ” in Scripture");
});

// Verse count from references like "Proverbs 3:5–6" or "Psalm 27:14"
function verseCount(ref) {
  const m = /(\d+):(\d+)(?:[–-](\d+))?$/.exec(ref.trim());
  if (!m) { fail("Can't read reference: " + ref); return 0; }
  return m[3] ? (+m[3] - +m[2] + 1) : 1;
}
const refs = days.map((d) => d.scripture && d.scripture.reference).filter(Boolean);
const unique = [...new Set(refs.concat(["Isaiah 54:2"]))]; // Isaiah 54:2 also appears in About NEXT
const verses = unique.reduce((n, r) => n + verseCount(r), 0);

// Words of Scripture vs all text on the site
const html = fs.readFileSync(path.join(root, "index.html"), "utf8")
  .replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<style[\s\S]*?<\/style>/g, " ")
  .replace(/<svg[\s\S]*?<\/svg>/g, " ").replace(/<head>[\s\S]*?<\/head>/, " ")
  .replace(/<[^>]+>/g, " ");
const scriptureWords = days.reduce((n, d) => n + words(d.scripture.text), 0) +
  words("Enlarge the place of your tent, stretch your tent curtains wide, do not hold back; lengthen your cords, strengthen your stakes.");
const originalWords = days.reduce((n, d) =>
  n + words(d.theme) + d.reflection.reduce((a, p) => a + words(p), 0) + words(d.prayer) + words(d.practice || d.prompt), 0) +
  words(JSON.stringify(msgs)) + words(html);
const total = scriptureWords + originalWords;
const share = (100 * scriptureWords / total);

console.log("\nNIV quotation check");
console.log("  Verses quoted: " + verses + " (limit 500)");
console.log("  Scripture words: " + scriptureWords + " of " + total + " total words = " + share.toFixed(1) + "% (must stay under 25%)");
if (verses > 500) fail("More than 500 NIV verses");
if (share >= 25) fail("Scripture is 25% or more of the site's text");

// Reading time per day
const perDay = days.map((d) => words(d.scripture.text) + d.reflection.reduce((a, p) => a + words(p), 0) + words(d.prayer) + words(d.practice || d.prompt));
console.log("\nWords per day: " + Math.min(...perDay) + "–" + Math.max(...perDay) +
  " (about " + (Math.min(...perDay) / 200).toFixed(1) + "–" + (Math.max(...perDay) / 180).toFixed(1) + " minutes)");

// Schedule
const start = cfg.campaignStartDate;
console.log("\nSchedule (start " + start + ", after last day: " + cfg.afterLastDay + ")");
if (/^\d{4}-\d{2}-\d{2}$/.test(start || "")) {
  const s = Date.UTC(+start.slice(0, 4), +start.slice(5, 7) - 1, +start.slice(8, 10));
  days.forEach((d, i) => {
    const date = new Date(s + i * 86400000);
    const label = date.toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" });
    console.log("  " + String(d.day).padStart(2) + "  " + label.padEnd(12) + "  " + d.theme + "  (" + d.scripture.reference + ")");
  });
} else fail("campaignStartDate must look like 2026-10-04");

console.log(problems ? "\n" + problems + " problem(s) found.\n" : "\nAll checks passed.\n");
process.exit(problems ? 1 : 0);
