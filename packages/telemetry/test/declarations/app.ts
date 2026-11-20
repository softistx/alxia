// An app behind telemetry, behind exported functions whose return types are
// inferred: a declaration build must be able to name each one through
// `@softistx/alxia-telemetry`, `@softistx/alxia` and `@softistx/telemetry` alone (TS2883
// otherwise).
import { alxia } from '@softistx/alxia';
import { telemetry } from '@softistx/alxia-telemetry';
import { createTelemetry } from '@softistx/telemetry';

const tracing = telemetry({
	instance: createTelemetry('checkout'),
	traced: ({ url }) => url.pathname !== '/health',
	traceResponse: true,
});

export function traced() {
	return alxia()
		.use(tracing)
		.get('/', ({ span, telemetry: instance, reply }) =>
			reply(200, {
				traced: span !== undefined,
				closing: typeof instance.close,
			}),
		);
}

export function tracer() {
	return telemetry({ service: 'checkout' });
}
