/**
 * The plugin that tells the observers around the endpoint — `@alxia/logger`,
 * `@alxia/telemetry` — which operation each request executes.
 */
import { reportOperation } from '@alxia/core';
import { definePlugin } from '@graxia/core';
import { getOperationAST } from 'graphql';

interface Executed {
	readonly document: Parameters<typeof getOperationAST>[0];
	readonly operationName?: string | null | undefined;
	readonly contextValue: unknown;
}

function report(args: Executed): void {
	const operation = getOperationAST(args.document, args.operationName);
	if (operation === undefined || operation === null) return;
	reportOperation(args.contextValue as object, {
		type: operation.operation,
		name: operation.name?.value,
	});
}

/** A graxia plugin reporting each operation graxia executes or subscribes to. */
export function reportsOperations() {
	return definePlugin({
		name: 'alxia-report-operations',
		onExecute: ({ args }) => report(args as Executed),
		onSubscribe: ({ args }) => report(args as Executed),
	});
}
