// Entry program for the make.fun Boost X bounty, round
// boost-x-daily-20261210-2000 ("Boost make.fun's newest posts on X").
//
// POSTS.json beside this file lists the quote posts that make up the
// entry. This program checks the shape of every listed address and
// whether they all belong to one X account, then drops a small JSON
// summary into the output directory. It talks to no network and reads
// nothing beyond the entry folder. Node 22+, built-in modules only,
// and the summary is byte-for-byte the same on every run.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const entryDir = process.env.MAKEFUN_BOT_DIR ?? "/bot";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// A status address looks like https://x.com/<handle>/status/<digits>.
// twitter.com works too, and either host may carry a www. or mobile.
// prefix. The /i/web/status/<digits> shape names no handle. A trailing
// slash, query string, or fragment does not change which post it is,
// so all three are allowed and ignored.
const statusPattern =
  /^https:\/\/(?:www\.|mobile\.)?(?:x\.com|twitter\.com)\/(?:([A-Za-z0-9_]{1,15})\/status\/(\d+)|i\/web\/status\/(\d+))\/?(?:[?#].*)?$/;

function inspect(raw) {
  const match = statusPattern.exec(raw.trim());
  if (match === null) {
    return { url: raw, handle: null, status_id: null, valid: false };
  }
  const handle = match[1] ?? null;
  const statusId = match[2] ?? match[3];
  return { url: raw, handle, status_id: statusId, valid: true };
}

const listed = JSON.parse(readFileSync(join(entryDir, "POSTS.json"), "utf8"));
const addresses = Array.isArray(listed.posts) ? listed.posts : [];
const inspected = addresses.map((item) => inspect(String(item)));

const handles = [...new Set(inspected.map((post) => post.handle).filter(Boolean))];
const oneAccount = handles.length === 1;
const everyAddressValid =
  inspected.length > 0 && inspected.every((post) => post.valid);

const summary = {
  post_count: inspected.length,
  x_account: oneAccount ? handles[0] : null,
  all_from_one_account: oneAccount,
  all_valid: everyAddressValid,
  complete:
    inspected.length >= 1 &&
    inspected.length <= 4 &&
    oneAccount &&
    everyAddressValid,
  posts: inspected,
};

mkdirSync(outputDir, { recursive: true });
writeFileSync(
  join(outputDir, "output.json"),
  JSON.stringify(summary, null, 2) + "\n",
  "utf8",
);
