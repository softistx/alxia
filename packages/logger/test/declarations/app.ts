// An app behind the logger, behind exported functions whose return types are
// inferred: a declaration build must be able to name each one through
// `@softistx/alxia-logger` and `@softistx/alxia` alone (TS2883 otherwise).
import { alxia } from '@softistx/alxia';
import { logger } from '@softistx/alxia-logger';

export function logged() {
	return alxia()
		.use(
			logger({
				header: 'x-trace-id',
				skip: (_request, url) => url.pathname === '/health',
			}),
		)
		.get('/', ({ log, requestId, reply }) => {
			log.info('home', { requestId });
			return reply(200, requestId);
		});
}

export function logging() {
	return logger();
}
