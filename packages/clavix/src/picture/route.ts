import {
	alxia,
	type BaseContext,
	definePlugin,
	type RequiresOf,
} from '@softistx/alxia';
import { CLAVIX_PICTURE_PATH, type ClavixPictureHandler } from './picture';

/**
 * The handler as an alxia plugin: `GET /media/accounts/:accountId/picture`.
 * Mount it with `app.plugin(...)`. A handler cannot return a raw `Response`
 * (the picture streams), so the route is a middleware that answers.
 *
 * The route's context is the handler's third argument, so `authorize` can
 * read what the app's middlewares added (the viewer, say). Type it with the
 * handler's `Ctx`: the plugin then requires it of the app that mounts it.
 *
 * ```ts
 * const picture = clavixPictureHandler<BaseContext & { viewer: Viewer | null }>({
 *   machine,
 *   issuer,
 *   authorize: (_request, accountId, { viewer }) => viewer?.canSee(accountId) ?? false,
 * });
 * alxia().plugin(viewerPlugin).plugin(clavixPictureRoute(picture));
 * ```
 */
export function clavixPictureRoute<Ctx extends object = BaseContext>(
	handler: ClavixPictureHandler<Ctx>,
) {
	// Built on a plain `alxia()`: the context the route passes on is the
	// whole one at run time, and `definePlugin` types what it requires.
	return definePlugin<RequiresOf<Ctx, 'authorize'>>()(() =>
		alxia().get(
			CLAVIX_PICTURE_PATH,
			(context) =>
				(handler as ClavixPictureHandler<unknown>)(
					context.request,
					context.params.accountId,
					context,
				),
			({ reply }) => reply(404, { error: 'not_found' }),
		),
	);
}
