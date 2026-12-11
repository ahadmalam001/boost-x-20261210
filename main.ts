// Boost X entry program for the make.fun bounty "Boost make.fun's newest
// posts on X", round boost-x-daily-20261210-2000.
//
// In plain terms: this program reads the quoted X posts listed in
// POSTS.json (1 to 4 of them), checks that each one is a well-formed X
// status link and that they all come from a single account, then writes
// a small deterministic summary of them as JSON. The house runs this
// program and reads the summary; it makes no network requests and reads
// nothing outside the repository directory.
//
// Written for this round on 11 Dec 2026. Node 22, standard library only.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Where the entry files live, and where the summary goes. The house sets
// these; the defaults match the house sandbox layout.
const botDir = process.env.MAKEFUN_BOT_DIR ?? "/bot";
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// Hosts accepted for a status link, after stripping an optional "www."
// or "mobile." prefix.
const acceptedHosts = new Set(["x.com", "twitter.com"]);

function stripPrefix(host) {
  for (const prefix of ["www.", "mobile."]) {
    if (host.startsWith(prefix)) {
      return host.slice(prefix.length);
    }
  }
  return host;
}

function allDigits(text) {
  return text.length > 0 && [...text].every((ch) => ch >= "0" && ch <= "9");
}

// Split one post URL into its handle and status id, or return nulls when
// the URL is not a status link we recognise. A quote post's own address
// is what goes in POSTS.json; the pool post it quotes is read by the
// house from X, not from this file.
function parsePostLink(raw) {
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return { url: raw, handle: null, status_id: null, valid: false };
  }

  if (parsed.protocol !== "https:") {
    return { url: raw, handle: null, status_id: null, valid: false };
  }

  if (!acceptedHosts.has(stripPrefix(parsed.hostname.toLowerCase()))) {
    return { url: raw, handle: null, status_id: null, valid: false };
  }

  const parts = parsed.pathname.split("/").filter((piece) => piece !== "");

  // Two shapes: /<handle>/status/<id> and /i/web/status/<id>.
  let handle = null;
  let statusId = null;

  if (parts.length === 3 && parts[1] === "status" && allDigits(parts[2])) {
    handle = parts[0];
    statusId = parts[2];
  } else if (
    parts.length === 4 &&
    parts[0] === "i" &&
    parts[1] === "web" &&
    parts[2] === "status" &&
    allDigits(parts[3])
  ) {
    handle = null;
    statusId = parts[3];
  }

  const ok = statusId !== null && (handle !== null || parts[0] === "i");
  return { url: raw, handle, status_id: statusId, valid: ok };
}

function main() {
  const inputPath = join(botDir, "POSTS.json");
  const rawInput = readFileSync(inputPath, "utf8");
  const parsedInput = JSON.parse(rawInput);

  const urls = Array.isArray(parsedInput.posts) ? parsedInput.posts : [];
  const entries = urls.map((item) => parsePostLink(String(item)));

  const handles = new Set(
    entries.filter((entry) => entry.handle !== null).map((entry) => entry.handle),
  );
  const singleAccount = handles.size === 1;
  const accountName = singleAccount ? [...handles][0] : null;
  const everyValid = entries.length > 0 && entries.every((entry) => entry.valid);
  const done =
    entries.length >= 1 && entries.length <= 4 && singleAccount && everyValid;

  const summary = {
    post_count: entries.length,
    x_account: accountName,
    all_from_one_account: singleAccount,
    all_valid: everyValid,
    complete: done,
    posts: entries,
  };

  mkdirSync(outDir, { recursive: true });
  const target = join(outDir, "output.json");
  writeFileSync(target, JSON.stringify(summary, null, 2) + "\n", "utf8");
}

main();
