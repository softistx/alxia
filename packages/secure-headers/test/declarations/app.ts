// An app behind the secure headers, behind exported functions whose return
// types are inferred: a declaration build must be able to name each one
// through `@softistx/alxia-secure-headers` and `@softistx/alxia` alone (TS2883 otherwise).
import { alxia } from '@softistx/alxia';
import {
	clearSiteData,
	csp,
	NONCE,
	pageHeaders,
	secureHeaders,
} from '@softistx/alxia-secure-headers';

export function secured() {
	return alxia()
		.use(secureHeaders({ referrerPolicy: 'same-origin' }))
		.get('/', ({ reply }) => reply(200, 'ok'));
}

export function withNonce() {
	return alxia()
		.use(
			secureHeaders({
				nonce: true,
				contentSecurityPolicy: `script-src 'self'; style-src 'self' ${NONCE}`,
			}),
		)
		.get('/', ({ nonce, reply }) => reply(200, { nonce }));
}

export function withCacheControl() {
	return alxia()
		.use(
			secureHeaders({
				nonce: true,
				contentSecurityPolicy: `script-src 'self' ${NONCE}`,
				cacheControl: 'private, no-store',
			}),
		)
		.get('/', ({ reply }) => reply(200, 'ok'));
}

export function withDirectives() {
	return alxia()
		.use(
			secureHeaders({
				nonce: true,
				contentSecurityPolicy: csp({
					'default-src': ["'self'"],
					'script-src': ["'self'", NONCE],
					'upgrade-insecure-requests': true,
				}),
			}),
		)
		.get('/', ({ nonce, reply }) => reply(200, { nonce }));
}

export function pages() {
	return alxia()
		.use(pageHeaders({ https: true }))
		.get('/', ({ nonce, reply }) => reply(200, { nonce }));
}

export function signOut() {
	const cleared = clearSiteData(['cache']);
	return alxia()
		.use('/sign-out', cleared)
		.use('/sign-out.data', cleared)
		.post('/sign-out', ({ reply }) => reply(204));
}

export function noncePlugin() {
	return secureHeaders({
		nonce: true,
		contentSecurityPolicy: "script-src 'self'",
	});
}

export function plainPlugin() {
	return secureHeaders();
}
