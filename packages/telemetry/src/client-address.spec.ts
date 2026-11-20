import { afterEach, describe, expect, test } from 'bun:test';
import { alxia } from '@softistx/alxia';
import {
	createTelemetry,
	type Exporter,
	type Signal,
	type SpanRecord,
	uninstallTelemetry,
} from '@softistx/telemetry';
import { CLIENT_ADDRESS } from './attributes';
import { telemetry } from './telemetry';

afterEach(() => uninstallTelemetry());

const from = (peer: string) =>
	({ requestIP: () => ({ address: peer }) }) as unknown as Bun.Server<unknown>;

async function spanWith(clientAddress?: boolean): Promise<SpanRecord> {
	const signals: Signal[] = [];
	const exporter: Exporter = {
		export(_resource, batch) {
			signals.push(...batch);
		},
	};
	const instance = createTelemetry('alxia-test', {
		exporters: [exporter],
		batch: 1,
	});
	const app = alxia()
		.use(
			telemetry({
				instance,
				...(clientAddress === undefined ? {} : { clientAddress }),
			}),
		)
		.get('/', ({ reply }) => reply(200, { ok: true }));
	await app.fetch(new Request('http://app.internal/'), from('198.51.100.7'));
	await instance.close();
	return signals.find((s): s is SpanRecord => s.type === 'span') as SpanRecord;
}

describe('client.address', () => {
	test('is recorded by default', async () => {
		expect((await spanWith()).attributes[CLIENT_ADDRESS]).toBe('198.51.100.7');
	});

	test('is left off the span with clientAddress: false', async () => {
		expect(CLIENT_ADDRESS in (await spanWith(false)).attributes).toBe(false);
	});
});
