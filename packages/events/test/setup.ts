import { afterAll } from 'bun:test';
import { MongoMemoryReplSet } from 'mongodb-memory-server-core';

// Preloaded by `bun test` (bunfig.toml): one in-memory MongoDB, a one-node
// replica set so that transactions work, for the whole run.
const replSet = await MongoMemoryReplSet.create({
	replSet: { count: 1, storageEngine: 'wiredTiger' },
});
Bun.env['MONGO_URI'] = replSet.getUri();

// Stopping the replica set is a graceful mongod shutdown (WiredTiger checkpoint
// and replica-set teardown): about 3 s on a quiet machine, close to bun's
// default 5 s hook timeout, so a busy machine overruns it (see #899).
const SHUTDOWN_TIMEOUT_MS = 30_000;

afterAll(async () => {
	const { closeTestClient } = await import('./harness');
	await closeTestClient();
	await replSet.stop();
}, SHUTDOWN_TIMEOUT_MS);
