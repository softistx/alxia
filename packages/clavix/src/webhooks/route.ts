import { alxia } from '@softistx/alxia';
import type { ClavixWebhooks } from './types';
import { answerHeaders } from './webhooks';

/** Where Clavix's webhook endpoint is registered, by default. */
export const CLAVIX_WEBHOOK_PATH = '/webhooks/clavix' as const;

/**
 * The receiver as an alxia plugin: `POST <path>` answering what the receiver
 * answers. Mount it with `app.plugin(...)`; the signature is checked over the
 * exact bytes, so give it no body parser or validator.
 *
 * ```ts
 * const app = alxia().plugin(clavixWebhookRoute(webhooks));
 * ```
 */
export function clavixWebhookRoute(
	webhooks: ClavixWebhooks,
	path: `/${string}` = CLAVIX_WEBHOOK_PATH,
) {
	return alxia().post(path, async ({ request, reply }) => {
		const status = await webhooks.receive(request);
		return reply(status, undefined, { headers: answerHeaders(status) });
	});
}
