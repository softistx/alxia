import { oncePerRequest } from './once-per-request';

/**
 * What `batchLoader` returns: ask for one key, or for several with `many`.
 * A key missing from the loaded map resolves to `undefined`, or to the
 * `fallback` given to `batchLoader`.
 */
export interface BatchLoader<K, V, M = V | undefined> {
	(key: K): Promise<M>;
	/** The values of `keys`, in the order asked, duplicates included. */
	many(keys: readonly K[]): Promise<M[]>;
}

export interface BatchLoaderOptions<V> {
	/** Resolved for a key `load` did not return (e.g. `[]` for a list). */
	fallback: () => V;
}

interface Batch<K, V> {
	promises: Map<K, Promise<V | undefined>>;
	settle: Map<
		K,
		{ resolve: (v: V | undefined) => void; reject: (e: unknown) => void }
	>;
}

/**
 * A loader scoped to a request. Every key asked for in the same tick (one
 * per parent of a list field) is collected, de-duplicated, and loaded with
 * one call to `load`. `request` is any object that lives as long as the
 * request (the resolvers' context); `name` tells the loaders of one request
 * apart, and the first `load` given for a name is the one kept.
 *
 * `load` receives the distinct keys and returns a `Map` from key to value. A
 * key it leaves out resolves to `undefined` (or the `fallback`); a key it maps
 * to an `Error` rejects that key's callers alone; a `load` that throws or
 * rejects rejects every caller of the batch. Nothing is cached between ticks,
 * so a later read sees fresh data.
 */
export function batchLoader<K, V>(
	request: object,
	name: string,
	load: (keys: K[]) => Promise<ReadonlyMap<K, V | Error>>,
): BatchLoader<K, V>;
export function batchLoader<K, V>(
	request: object,
	name: string,
	load: (keys: K[]) => Promise<ReadonlyMap<K, V | Error>>,
	options: BatchLoaderOptions<V>,
): BatchLoader<K, V, V>;
export function batchLoader<K, V>(
	request: object,
	name: string,
	load: (keys: K[]) => Promise<ReadonlyMap<K, V | Error>>,
	options?: BatchLoaderOptions<V>,
): BatchLoader<K, V, V | undefined> {
	return oncePerRequest(request, `batchLoader:${name}`, () =>
		create(load, options),
	);
}

function create<K, V>(
	load: (keys: K[]) => Promise<ReadonlyMap<K, V | Error>>,
	options: BatchLoaderOptions<V> | undefined,
): BatchLoader<K, V, V | undefined> {
	let batch: Batch<K, V> | null = null;

	const run = async (current: Batch<K, V>): Promise<void> => {
		try {
			const values = await load([...current.settle.keys()]);
			for (const [key, s] of current.settle) {
				const value = values.get(key);
				if (value instanceof Error) s.reject(value);
				else if (value === undefined && options) s.resolve(options.fallback());
				else s.resolve(value);
			}
		} catch (error) {
			for (const s of current.settle.values()) s.reject(error);
		}
	};

	const one = (key: K): Promise<V | undefined> => {
		if (!batch) {
			const current: Batch<K, V> = { promises: new Map(), settle: new Map() };
			batch = current;
			queueMicrotask(() => {
				batch = null;
				void run(current);
			});
		}
		const known = batch.promises.get(key);
		if (known) return known;
		const current = batch;
		const promise = new Promise<V | undefined>((resolve, reject) => {
			current.settle.set(key, { resolve, reject });
		});
		current.promises.set(key, promise);
		return promise;
	};

	const loader = one as BatchLoader<K, V, V | undefined>;
	loader.many = (keys) => Promise.all(keys.map(one));
	return loader;
}
