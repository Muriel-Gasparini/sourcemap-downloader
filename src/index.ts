#!/usr/bin/env node

import { CLIRunner } from './cli/cli-runner.js';

const runner = new CLIRunner();
const args = process.argv.slice(2);

runner.run(args).catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
