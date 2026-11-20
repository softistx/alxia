/**
 * The plugin that tells the observers around the endpoint — `@alxia/logger`,
 * `@alxia/telemetry` — which operation graxia runs. Over HTTP it reports the
 * request's operation (`reportOperation`). Over a WebSocket, whose upgrade
 * was answered long before, it starts and ends each operation
 * (`startOperation`) from graxia's `onExecute` and `onSubscribe` hooks and
 * the operation's `signal`, as graxia's guide to observing each socket
 * operation describes; a document refused by validation never executes, so
 * `onValidate` tells that one, finding the socket through `upgraded`.
 */
import {
	type OperationOutcome,
	reportOperation,
	startOperation,
} from '@alxia/core';
import { createStateKey, definePlugin } from '@graxia/core';
import { type DocumentNode, getOperationAST } from 'graphql';

type Report = Parameters<typeof reportOperation>[1];

/** Temporary, until graxia#135 hands a plugin the host context at validation. */
/** The sockets being upgraded, by their request: the host context each carries. */
const upgrading = new WeakMap<Request, object>();
const hostKey = createStateKey<object>('alxia-socket-host');
const nameKey = createStateKey<string | null>('alxia-operation-name');
const openKey = createStateKey<{ outcome: OperationOutcome }>(
	'alxia-operation-open',
);

/** Remembers `host`, the context of the upgrade of `request`, for its operations. */
export function upgraded(request: Request, host: object): void {
	upgrading.set(request, host);
}

interface Executed {
	readonly document: DocumentNode;
	readonly operationName?: string | null | undefined;
	readonly contextValue: unknown;
}

function describe(
	document: DocumentNode,
	name: string | null | undefined,
): Report | undefined {
	const operation = getOperationAST(document, name);
	if (operation === undefined || operation === null) return undefined;
	return { type: operation.operation, name: operation.name?.value };
}

const failed = (result: unknown): OperationOutcome =>
	typeof result === 'object' && result !== null && 'errors' in result
		? 'errors'
		: 'ok';

const isStream = (result: unknown): boolean =>
	typeof result === 'object' &&
	result !== null &&
	Symbol.asyncIterator in result;

/** `source`, its failure marked on `open`: a source that throws ends the operation with errors. */
function marking(
	source: AsyncIterable<unknown>,
	open: { outcome: OperationOutcome },
): AsyncIterable<unknown> {
	return {
		[Symbol.asyncIterator]() {
			const iterator = source[Symbol.asyncIterator]();
			const mark = (error: unknown): never => {
				open.outcome = 'errors';
				throw error;
			};
			const wrapped: AsyncIterator<unknown> = {
				next: (...args) => iterator.next(...args).catch(mark),
				[Symbol.asyncIterator]: () => wrapped,
			} as AsyncIterator<unknown>;
			if (iterator.return) {
				wrapped.return = (value) => iterator.return?.(value) as never;
			}
			if (iterator.throw) {
				wrapped.throw = (error) => iterator.throw?.(error) as never;
			}
			return wrapped;
		},
	};
}

/** A graxia plugin reporting each operation graxia executes or subscribes to. */
export function reportsOperations() {
	return definePlugin({
		name: 'alxia-report-operations',
		onRequest: ({ request, state }) => {
			const host = upgrading.get(request);
			if (host !== undefined) state.set(hostKey, host);
		},
		onParse: ({ params, state }) => {
			if (state.has(hostKey)) state.set(nameKey, params.operationName ?? null);
		},
		onValidate: ({ document, state }) => {
			const host = state.get(hostKey);
			if (host === undefined) return;
			return ({ errors }) => {
				if (errors === undefined || errors.length === 0) return;
				const report = describe(document, state.get(nameKey));
				if (report !== undefined) startOperation(host, report)('errors');
			};
		},
		onExecute: ({ args }) => {
			const { document, operationName, contextValue } = args as Executed;
			const report = describe(document, operationName);
			if (report === undefined) return;
			reportOperation(contextValue as object, report);
			const end = startOperation(contextValue as object, report);
			return ({ result }) => end(failed(result));
		},
		onSubscribe: ({ args, state }) => {
			const { document, operationName, contextValue } = args as Executed;
			const report = describe(document, operationName);
			if (report === undefined) return;
			const context = contextValue as { signal?: AbortSignal };
			reportOperation(context, report);
			const end = startOperation(context, report);
			const open = { outcome: 'ok' as OperationOutcome };
			state.set(openKey, open);
			context.signal?.addEventListener('abort', () => end(open.outcome), {
				once: true,
			});
			// Temporary, until graxia#136 (an error of the source, and of a chunk, seen by a hook).
			// The stream is created; a refusal arrives as a result, not a stream.
			return ({ result, setResult }) => {
				if (isStream(result)) {
					setResult(marking(result as AsyncIterable<unknown>, open) as never);
					return;
				}
				open.outcome = failed(result);
				end(open.outcome);
			};
		},
		onResultChunk: ({ chunk, state }) => {
			const open = state.get(openKey);
			if (open !== undefined && failed(chunk) === 'errors') {
				open.outcome = 'errors';
			}
		},
	});
}
