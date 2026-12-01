import type { NotificationClickEventLike, PushEventLike } from './push';

/**
 * The part of the service worker's global scope that `startWorker` reads,
 * declared here so no WebWorker-only type reaches the package's declarations
 * (the DOM lib has no `ServiceWorkerGlobalScope`).
 */
export interface WorkerScope {
	readonly location: { readonly origin: string };
	skipWaiting(): Promise<void>;
	readonly registration: {
		showNotification(
			title: string,
			options?: {
				body?: string;
				tag?: string;
				icon?: string;
				badge?: string;
				data?: unknown;
			},
		): Promise<void>;
	};
	readonly clients: {
		matchAll(options: {
			type: 'window';
			includeUncontrolled: boolean;
		}): Promise<
			ReadonlyArray<{
				url: string;
				focus(): Promise<unknown>;
				navigate?(url: string): Promise<unknown>;
			}>
		>;
		openWindow(url: string): Promise<unknown>;
	};
	addEventListener(
		type: 'activate' | 'message',
		listener: (event: {
			data?: unknown;
			waitUntil(promise: Promise<unknown>): void;
		}) => void,
	): void;
	addEventListener(
		type: 'push',
		listener: (event: PushEventLike) => void,
	): void;
	addEventListener(
		type: 'notificationclick',
		listener: (event: NotificationClickEventLike) => void,
	): void;
}

/** The worker's scope. Called only inside `startWorker`, never at module load. */
export const workerScope = (): WorkerScope =>
	globalThis as unknown as WorkerScope;
