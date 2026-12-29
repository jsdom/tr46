import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { STATUS_MAPPING } from "../lib/statusMapping.js";

const { unicodeVersion } = JSON.parse(
  await readFile(path.resolve(import.meta.dirname, "../package.json"), "utf8"),
);

const response = await fetch(
  `https://unicode.org/Public/${unicodeVersion}/idna/IdnaMappingTable.txt`,
);
if (!response.ok) {
  throw new Error(`Failed to fetch IdnaMappingTable.txt: ${response.status}`);
}
const body = await response.text();

const lines = [];

for (const line of body.split("\n")) {
  const data = line.split("#")[0]; // Remove comments
  const cells = data.split(";").map((c) => {
    return c.trim();
  });
  if (cells.length === 1) {
    continue;
  }

  // Parse ranges to int[2] array
  const range = cells[0].split("..");
  const start = Number.parseInt(range[0], 16);
  const end = Number.parseInt(range[1] || range[0], 16);
  cells[0] = end === start ? start : [start, end];

  cells[1] = STATUS_MAPPING[cells[1]];

  if (cells[1] === STATUS_MAPPING.valid) {
    lines.push(cells.slice(0, 2));
    continue;
  }

  if (cells[2] !== undefined) {
    // Parse replacement to int[] array
    let replacement = cells[2].split(" ");
    if (replacement[0] === "") {
      // Empty array
      replacement = [];
    }

    replacement = replacement.map((r) => {
      return Number.parseInt(r, 16);
    });

    cells[2] = String.fromCodePoint(...replacement);
  }

  lines.push(cells);
}

// We could drop valid chars, but those are only ~1000 ranges and
// binary search is way to quick to even notice that

await writeFile(
  path.resolve(import.meta.dirname, "../lib/mappingTable.json"),
  JSON.stringify(lines),
);
