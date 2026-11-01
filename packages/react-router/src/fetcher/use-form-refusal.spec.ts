import { describe, expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { act, createElement, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import type { FormErrors } from '../errors/form-errors';
import { type FormRefusalResult, useFormRefusal } from './use-form-refusal';

/** What the hook answers on each of `renders` renders of the same result. */
const read = (result: FormRefusalResult | undefined, renders = 1) => {
	const seen: (FormErrors | undefined)[] = [];
	const Probe = () => {
		seen.push(useFormRefusal(result));
		return null;
	};
	for (let i = 0; i < renders; i++) renderToString(createElement(Probe));
	return seen;
};

describe('useFormRefusal', () => {
	test('is the form errors of a refusal that carries field errors', () => {
		expect(read({ fieldErrors: { title: 'Required' }, error: '' })[0]).toEqual({
			fieldErrors: { title: 'Required' },
			formError: undefined,
		});
		expect(
			read({ fieldErrors: { title: 'Required' }, error: 'Also' })[0],
		).toEqual({ fieldErrors: { title: 'Required' }, formError: 'Also' });
	});

	test('is undefined for no answer, a done step or a refusal with no field errors', () => {
		expect(read(undefined)[0]).toBeUndefined();
		expect(read({ ok: true })[0]).toBeUndefined();
		expect(read({ error: 'Down' })[0]).toBeUndefined();
	});

	test('is the same object for the same result across re-renders', async () => {
		const globals = globalThis as Record<string, unknown>;
		const win = new Window({ url: 'https://app.test/' });
		const keys = ['window', 'document', 'navigator', 'HTMLElement', 'Node'];
		const saved = keys.map((key) => globals[key]);
		for (const key of keys) {
			Object.defineProperty(globals, key, {
				value: (win as unknown as Record<string, unknown>)[key],
				configurable: true,
				writable: true,
			});
		}
		globals['IS_REACT_ACT_ENVIRONMENT'] = true;
		const result = { fieldErrors: { title: 'Required' }, error: '' };
		const seen: (FormErrors | undefined)[] = [];
		let bump = () => {};
		const Probe = () => {
			const [, set] = useState(0);
			bump = () => set((n) => n + 1);
			seen.push(useFormRefusal(result));
			return null;
		};
		const root = createRoot(win.document.createElement('div') as never);
		await act(async () => root.render(createElement(Probe)));
		await act(async () => bump());
		await act(async () => root.unmount());
		keys.forEach((key, i) => {
			Object.defineProperty(globals, key, {
				value: saved[i],
				configurable: true,
				writable: true,
			});
		});
		globals['IS_REACT_ACT_ENVIRONMENT'] = undefined;
		expect(seen.length).toBeGreaterThan(1);
		expect(seen[1]).toBe(seen[0]);
	});
});
