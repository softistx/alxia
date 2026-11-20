/**
 * A minimal `graphql-transport-ws` client for the specs: the part of
 * `graphql-ws`'s `createClient` they use (`subscribe`, `dispose`, the
 * `closed` event), over the platform's `WebSocket`, so the package needs no
 * WebSocket client of its own.
 */

export interface FormattedExecutionResult {
	data?: Record<string, any> | null;
	errors?: readonly { message: string }[];
	extensions?: Record<string, unknown>;
}

export interface Sink<T = FormattedExecutionResult> {
	next(value: T): void;
	error(error: unknown): void;
	complete(): void;
}

export interface ClientOptions {
	url: string;
	connectionParams?: Record<string, unknown> | undefined;
	on?: { closed?: (event: unknown) => void };
	// Accepted for source compatibility with graphql-ws; this client never retries.
	webSocketImpl?: unknown;
	retryAttempts?: number;
	lazy?: boolean;
}

export interface Client {
	subscribe<T = FormattedExecutionResult>(
		payload: { query: string; variables?: Record<string, unknown> },
		sink: Sink<T>,
	): () => void;
	iterate<T = FormattedExecutionResult>(payload: {
		query: string;
		variables?: Record<string, unknown>;
	}): AsyncGenerator<T>;
	dispose(): Promise<void>;
}

export function createClient(options: ClientOptions): Client {
	const sinks = new Map<string, Sink<any>>();
	let socket: WebSocket | undefined;
	let ready: Promise<WebSocket> | undefined;
	let next = 0;

	function connect(): Promise<WebSocket> {
		ready ??= new Promise<WebSocket>((resolve, reject) => {
			const ws = new WebSocket(options.url, 'graphql-transport-ws');
			socket = ws;
			ws.onopen = () =>
				ws.send(
					JSON.stringify({
						type: 'connection_init',
						...(options.connectionParams === undefined
							? {}
							: { payload: options.connectionParams }),
					}),
				);
			ws.onmessage = (event) => {
				const message = JSON.parse(String(event.data));
				if (message.type === 'connection_ack') return resolve(ws);
				if (message.type === 'ping') {
					return ws.send(JSON.stringify({ type: 'pong' }));
				}
				const sink = sinks.get(message.id);
				if (sink === undefined) return;
				if (message.type === 'next') sink.next(message.payload);
				else if (message.type === 'error') {
					sinks.delete(message.id);
					sink.error(message.payload);
				} else if (message.type === 'complete') {
					sinks.delete(message.id);
					sink.complete();
				}
			};
			ws.onclose = (event) => {
				reject(event);
				for (const sink of sinks.values()) sink.error(event);
				sinks.clear();
				options.on?.closed?.(event);
			};
		});
		return ready;
	}

	return {
		subscribe(payload, sink) {
			const id = String(next++);
			sinks.set(id, sink);
			connect().then(
				(ws) => ws.send(JSON.stringify({ id, type: 'subscribe', payload })),
				() => {},
			);
			return () => {
				if (!sinks.delete(id)) return;
				if (socket?.readyState === WebSocket.OPEN) {
					socket.send(JSON.stringify({ id, type: 'complete' }));
				}
			};
		},
		async *iterate<T>(payload: { query: string }) {
			const queue: T[] = [];
			let finished = false;
			let failure: unknown;
			let wake: (() => void) | undefined;
			const poke = () => wake?.();
			const stop = this.subscribe<T>(payload, {
				next(value) {
					queue.push(value);
					poke();
				},
				error(error) {
					failure = error;
					finished = true;
					poke();
				},
				complete() {
					finished = true;
					poke();
				},
			});
			try {
				while (true) {
					if (queue.length > 0) yield queue.shift() as T;
					else if (finished) break;
					else await new Promise<void>((resolve) => (wake = resolve));
				}
				if (failure !== undefined) throw failure;
			} finally {
				stop();
			}
		},
		async dispose() {
			if (socket === undefined || socket.readyState === WebSocket.CLOSED)
				return;
			const closed = new Promise<void>((resolve) => {
				socket?.addEventListener('close', () => resolve());
			});
			socket.close(1000, 'Normal Closure');
			await closed;
		},
	};
}
