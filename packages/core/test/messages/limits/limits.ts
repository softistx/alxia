// The mistakes a call reports beyond what a middleware reads, one per
// line, in the order `use-messages.spec.ts` reads them: each a single
// error naming the cause.
import {
	alxia,
	compose,
	defineMiddleware,
	type Empty,
	type Middleware,
	responds,
	validate,
} from '@softistx/alxia';
import { z } from 'zod';

const m = defineMiddleware<Empty>()((_ctx, next) => next());
const ok = () => new Response('ok');
declare function audit(options?: { level?: string }): Middleware<Empty>;

// 1: a route, a ninth middleware.
alxia().get('/a', m, m, m, m, m, m, m, m, m, ok);
// 2: a route with options, a ninth middleware.
alxia().post('/b', { bodyLimit: 1024 }, m, m, m, m, m, m, m, m, m, ok);
// 3: a socket route, a ninth middleware.
alxia().ws('/c', m, m, m, m, m, m, m, m, m, { message: () => {} });
// 4: use, a validate().
alxia().use(validate({}));
// 5: use, a responds().
alxia().use(responds({ 200: z.string() }));
// 6: use, a factory given uncalled.
alxia().use(audit);
// 7: a route, a factory given uncalled.
alxia().get('/d', audit, ok);
// 8: a socket route with options, a ninth middleware.
alxia().ws('/e', { detail: {} }, m, m, m, m, m, m, m, m, m, {
	message: () => {},
});
// 9: route(operation), a ninth middleware.
const op = { method: 'GET', path: '/f', schema: {} } as const;
alxia().route(op, m, m, m, m, m, m, m, m, m, ok);
// 10: use, a ninth middleware.
alxia().use(m, m, m, m, m, m, m, m, m);
// 11: use, a compose() holding a validate().
alxia().use(compose(validate({})));
// 12: use, a compose() holding a responds(), after a middleware.
alxia().use(m, compose(m, responds({ 200: z.string() })));
// 13: use, a compose() holding both.
alxia().use(compose(validate({}), responds({ 200: z.string() })));
