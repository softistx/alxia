/**
 * The plugin that tells the observers around the endpoint — `@alxia/logger`,
 * `@alxia/telemetry` — which operation graxia runs. Over HTTP it reports the
 * request's operation (`reportOperation`). Over a WebSocket, whose upgrade
 * was answered long before, it starts and ends each operation
 * (`startOperation`) from graxia's `onExecute` and `onSubscribe` hooks and
 * the operation's `signal`, as graxia's guide to observing each socket
 * operation describes; a document refused by validation never executes, so
 * `onValidate` tells that one, finding the socket through the `serverContext`
 * graxia gives it. A throwing subscription source reaches `onResultChunk` as
 * an error chunk, which ends the operation with errors.
 */
import {
	type OperationOutcome,
	reportOperation,
	startOperation,
} from '@alxia/core';
import { createStateKey, definePlugin } from '@graxia/core';
import { type DocumentNode, getOperationAST } from 'graphql';

type Report = Parameters<typeof reportOperation>[1];

const nameKey = createStateKey<string | null>('alxia-operation-name');
const openKey = createStateKey<{ outcome: OperationOutcome }>(
	'alxia-operation-open',
);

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

const isStream = (result: unknown): boolean =>
	typeof result === 'object' &&
	result !== null &&
	Symbol.asyncIterator in result;

interface Incremental {
	readonly initialResult: unknown;
	readonly subsequentResults: AsyncGenerator<unknown, void, void>;
}

/** An `@defer`/`@stream` result: its first payload, then the rest. */
const isIncremental = (result: unknown): result is Incremental =>
	typeof result === 'object' &&
	result !== null &&
	'initialResult' in result &&
	'subsequentResults' in result;

/** A payload with errors: its own, or one of its `incremental` or `completed` entries. */
const carriesErrors = (chunk: unknown): boolean => {
	if (typeof chunk !== 'object' || chunk === null) return false;
	const payload = chunk as {
		errors?: unknown;
		incremental?: unknown;
		completed?: unknown;
	};
	if (Array.isArray(payload.errors) && payload.errors.length > 0) return true;
	return [payload.incremental, payload.completed].some(
		(entries) =>
			Array.isArray(entries) &&
			entries.some(
				(entry) =>
					typeof entry === 'object' &&
					entry !== null &&
					Array.isArray((entry as { errors?: unknown }).errors) &&
					(entry as { errors: unknown[] }).errors.length > 0,
			),
	);
};

/**
 * `subsequentResults`, ending the operation once it is done, thrown or
 * left by its client, with `errors` when a payload carried some.
 */
async function* observed(
	chunks: AsyncGenerator<unknown, void, void>,
	outcome: OperationOutcome,
	end: (outcome: OperationOutcome) => void,
): AsyncGenerator<unknown, void, void> {
	let current = outcome;
	try {
		for await (const chunk of chunks) {
			if (carriesErrors(chunk)) current = 'errors';
			yield chunk;
		}
	} catch (error) {
		current = 'errors';
		throw error;
	} finally {
		end(current);
	}
}

const failed = (result: unknown): OperationOutcome =>
	typeof result === 'object' && result !== null && 'errors' in result
		? 'errors'
		: 'ok';

/** A graxia plugin reporting each operation graxia executes or subscribes to. */
export function reportsOperations() {
	return definePlugin({
		name: 'alxia-report-operations',
		onParse: ({ params, state }) => {
			state.set(nameKey, params.operationName ?? null);
		},
		onValidate: ({ document, serverContext, state }) => {
			return ({ errors }) => {
				if (errors === undefined || errors.length === 0) return;
				const report = describe(document, state.get(nameKey));
				if (report !== undefined)
					startOperation(serverContext, report)('errors');
			};
		},
		onExecute: ({ args }) => {
			const { document, operationName, contextValue } = args as Executed;
			const report = describe(document, operationName);
			if (report === undefined) return;
			reportOperation(contextValue as object, report);
			const end = startOperation(contextValue as object, report);
			const signal = (contextValue as { signal?: AbortSignal }).signal;
			return ({ result, setResult }) => {
				if (!isIncremental(result)) return end(failed(result));
				// `@defer`/`@stream`: the operation lasts until its last payload.
				const first = carriesErrors(result.initialResult) ? 'errors' : 'ok';
				const subsequentResults = observed(
					result.subsequentResults,
					first,
					end,
				);
				signal?.addEventListener('abort', () => end(first), { once: true });
				setResult({ ...result, subsequentResults } as never);
			};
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
			// A stream is created; a refusal arrives as a result, not a stream.
			return ({ result }) => {
				if (isStream(result)) return;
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
