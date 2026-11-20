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
 * an error chunk, which ends the operation with errors. Under `@defer` and
 * `@stream` over a socket, the operation ends with its last payload, with
 * `errors` when one carried errors, or once with the outcome so far when its
 * client leaves.
 */
import {
	isOperationObserved,
	type OperationOutcome,
	reportOperation,
	startOperation,
} from '@alxia/core';
import { createStateKey, definePlugin } from '@graxia/core';
import {
	type DocumentNode,
	type ExperimentalIncrementalExecutionResults,
	getOperationAST,
	type LegacyExperimentalIncrementalExecutionResults,
} from 'graphql';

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

type IncrementalResults =
	| ExperimentalIncrementalExecutionResults
	| LegacyExperimentalIncrementalExecutionResults;

/** An `@defer`/`@stream` result: its first payload, then the rest (graxia's own guard). */
const isIncremental = (result: unknown): result is IncrementalResults =>
	typeof result === 'object' &&
	result !== null &&
	'initialResult' in result &&
	typeof (result as { subsequentResults?: { next?: unknown } })
		.subsequentResults?.next === 'function';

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
 * `chunks`, ending the operation once: when it is done, when a payload
 * rejects (`errors`), or when its client leaves (`return`), with the outcome
 * so far. A plain iterator and not a generator, so that `return()` reaches
 * `chunks` at once even while a `next()` is pending, as graxia's source needs.
 */
function observed<Chunks extends AsyncGenerator<unknown, void, void>>(
	chunks: Chunks,
	progress: { outcome: OperationOutcome },
	end: (outcome: OperationOutcome) => void,
): Chunks {
	const wrapped = {
		async next() {
			try {
				const step = await chunks.next();
				if (step.done === true) end(progress.outcome);
				else if (carriesErrors(step.value)) progress.outcome = 'errors';
				return step;
			} catch (error) {
				progress.outcome = 'errors';
				end('errors');
				throw error;
			}
		},
		return(value?: void) {
			end(progress.outcome);
			return chunks.return(value);
		},
		throw(error?: unknown) {
			return chunks.throw(error);
		},
		[Symbol.asyncIterator]() {
			return wrapped;
		},
	};
	// graphql's generator type also asks for `Symbol.asyncDispose`, which
	// graxia never calls: the cast stands for that one member.
	return wrapped as unknown as Chunks;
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
			return ({ result, setResult }) => {
				if (
					!isIncremental(result) ||
					!isOperationObserved(contextValue as object)
				)
					return end(failed(result));
				// `@defer`/`@stream`: the operation lasts until its last payload, or
				// until its client leaves.
				const progress = {
					outcome: carriesErrors(result.initialResult)
						? ('errors' as const)
						: ('ok' as const),
				};
				const signal = (contextValue as { signal?: AbortSignal }).signal;
				const onAbort = () => finish(progress.outcome);
				const finish = (outcome: OperationOutcome) => {
					signal?.removeEventListener('abort', onAbort);
					end(outcome);
				};
				signal?.addEventListener('abort', onAbort, { once: true });
				const subsequentResults = observed(
					result.subsequentResults,
					progress,
					finish,
				);
				// The spread of a union keeps both formats' members apart, so
				// TypeScript cannot see the result as one of them again.
				setResult({ ...result, subsequentResults } as typeof result);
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
