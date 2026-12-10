import { alxia } from '@softistx/alxia';
import { CLAVIX_PICTURE_PATH, type ClavixPictureHandler } from './picture';

/**
 * The handler as an alxia plugin: `GET /media/accounts/:accountId/picture`.
 * Mount it with `app.plugin(...)`. A handler cannot return a raw `Response`
 * (the picture streams), so the route is a middleware that answers.
 */
export function clavixPictureRoute(handler: ClavixPictureHandler) {
	return alxia().get(
		CLAVIX_PICTURE_PATH,
		({ request, params }) => handler(request, params.accountId),
		({ reply }) => reply(404, { error: 'not_found' }),
	);
}
