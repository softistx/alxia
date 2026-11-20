/** The route handler of the endpoint behind `graphql()`: each request goes to graxia. */
import {
	type BaseContext,
	isDev,
	type StatusCode,
	shutdownSignal,
} from '@softistx/alxia';
import type { Graxia } from '@softistx/graxia';
import type { DevOfRequest } from './explorer';

export type GraphQLServerContext = Record<string, any>;

/** What graxia is handed as its server context: the route's, minus what a resolver has no use for. */
export function serverContext(
	ctx: Record<string, unknown>,
): Record<string, unknown> {
	const {
		params: _params,
		query: _query,
		headers: _headers,
		cookies: _cookies,
		body: _body,
		reply: _reply,
		redirect: _redirect,
		...server
	} = ctx;
	return server;
}

export function graphqlHandler(graxia: Graxia<any>, devs: DevOfRequest) {
	return async function graphql(
		ctx: Record<string, unknown> & BaseContext & { readonly route: string },
	) {
		const { reply } = ctx;
		devs.set(ctx.request, isDev(ctx));
		const response = await graxia.fetch(
			ctx.request,
			serverContext(ctx) as never,
		);
		const body = endedOnShutdown(response, shutdownSignal(ctx));
		return reply(response.status as StatusCode, body ?? undefined, {
			headers: new Headers(response.headers),
		});
	};
}

/** A streaming body ended when the app starts shutting down, so the drain does not wait for it. */
function endedOnShutdown(
	response: Response,
	signal: AbortSignal,
): ReadableStream<Uint8Array> | null {
	const body = response.body;
	const type = response.headers.get('content-type') ?? '';
	if (body === null || !/text\/event-stream|multipart\/mixed/.test(type)) {
		return body;
	}
	const reader = body.getReader();
	const end = () => {
		signal.removeEventListener('abort', end);
		void reader.cancel();
		try {
			controller.close();
		} catch {}
	};
	let controller: ReadableStreamDefaultController<Uint8Array>;
	return new ReadableStream<Uint8Array>({
		start(started) {
			controller = started;
			if (signal.aborted) end();
			else signal.addEventListener('abort', end, { once: true });
		},
		async pull(controller) {
			const result = await reader.read().catch((error: unknown) => {
				signal.removeEventListener('abort', end);
				throw error;
			});
			if (result.done) {
				signal.removeEventListener('abort', end);
				try {
					controller.close();
				} catch {}
				return;
			}
			controller.enqueue(result.value);
		},
		cancel: (reason) => {
			signal.removeEventListener('abort', end);
			return reader.cancel(reason);
		},
	});
}
