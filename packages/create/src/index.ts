#!/usr/bin/env bun
/**
 * `create-alxia`, the package's bin: `bunx @softistx/alxia-create` runs it, and so
 * does `npx @softistx/alxia-create`.
 */
import { main, processIo } from './main';

process.exitCode = await main(
	process.argv.slice(2),
	process.cwd(),
	processIo(),
);
