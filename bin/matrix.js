#!/usr/bin/env node

import { main } from "../src/cli.js";

main(process.argv.slice(2)).then((exitCode) => {
  if (Number.isInteger(exitCode) && exitCode !== 0) process.exitCode = exitCode;
}).catch((error) => {
  console.error(`Matrix error: ${error.message}`);
  process.exitCode = 1;
});
