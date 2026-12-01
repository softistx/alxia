import { workerScope } from './scope';

/** What a push notice carries: the JSON payload the sender wrote. */
export interface PushPayload {
	title: string;
	body?: string;
	url?: string;
	tag?: string;
}

export interface PushOptions {
	/** The title shown when a push has no payload or an unreadable one. `'Notification'` by default. */
	fallbackTitle?: string;
	/** The notification's icon URL. */
	icon?: string;
	/** The notification's badge URL. */
	badge?: string;
}

/** The part of a `PushEvent` the helpers read. */
export interface PushEventLike {
	data?: { json(): unknown } | null | undefined;
	waitUntil(promise: Promise<unknown>): void;
}

/** The part of a `NotificationEvent` the helpers read. */
export interface NotificationClickEventLike {
	notification: { close(): void; data?: unknown };
	waitUntil(promise: Promise<unknown>): void;
}

const text = (value: unknown): string | undefined =>
	typeof value === 'string' && value !== '' ? value : undefined;

/** Reads the payload; `undefined` when there is none, it is not JSON or it has no usable shape. */
export function readPayload(event: PushEventLike): PushPayload | undefined {
	let raw: unknown;
	try {
		raw = event.data?.json();
	} catch {
		return undefined;
	}
	if (typeof raw !== 'object' || raw === null) return undefined;
	const record = raw as Record<string, unknown>;
	const title = text(record['title']);
	if (!title) return undefined;
	const body = text(record['body']);
	const url = text(record['url']);
	const tag = text(record['tag']);
	return {
		title,
		...(body && { body }),
		...(url && { url }),
		...(tag && { tag }),
	};
}

/**
 * Shows the pushed notice. Reads `{ title, body?, url?, tag? }`; with no
 * payload, or one that is not that shape, shows `fallbackTitle` so a push is
 * never silent. The `url` travels in the notification's `data` for the click.
 */
export function handlePush(
	event: PushEventLike,
	options: PushOptions = {},
): void {
	const payload = readPayload(event);
	const { registration } = workerScope();
	event.waitUntil(
		registration.showNotification(
			payload?.title ?? options.fallbackTitle ?? 'Notification',
			{
				...(payload?.body && { body: payload.body }),
				...(payload?.tag && { tag: payload.tag }),
				...(options.icon && { icon: options.icon }),
				...(options.badge && { badge: options.badge }),
				data: { url: payload?.url },
			},
		),
	);
}

/** The URL to open: absolute, same-origin, or `undefined` (a cross-origin or malformed URL is refused). */
export function sameOriginUrl(
	raw: unknown,
	origin: string,
): string | undefined {
	const value = text(raw);
	if (!value) return undefined;
	try {
		const url = new URL(value, origin);
		return url.origin === origin ? url.href : undefined;
	} catch {
		return undefined;
	}
}

/**
 * Closes the notification, then focuses an open same-origin window
 * (navigating it to the notice's `url` when it can, else opening `url`) or
 * opens `url`. A cross-origin `url` is refused: the app's own page is focused
 * or opened instead.
 */
export function handleNotificationClick(
	event: NotificationClickEventLike,
): void {
	event.notification.close();
	const scope = workerScope();
	const { origin } = scope.location;
	const data = event.notification.data as { url?: unknown } | null | undefined;
	const target = sameOriginUrl(data?.url, origin);
	event.waitUntil(
		(async () => {
			const windows = await scope.clients.matchAll({
				type: 'window',
				includeUncontrolled: true,
			});
			const open = windows.find((client) => {
				try {
					return new URL(client.url).origin === origin;
				} catch {
					return false;
				}
			});
			if (!open) {
				await scope.clients.openWindow(target ?? origin);
				return;
			}
			let navigated = !target;
			if (target && open.navigate) {
				try {
					await open.navigate(target);
					navigated = true;
				} catch {
					// An uncontrolled window refuses navigate(): open the url instead.
				}
			}
			try {
				await open.focus();
			} catch {
				// Focus is best effort.
			}
			if (!navigated && target) await scope.clients.openWindow(target);
		})(),
	);
}
