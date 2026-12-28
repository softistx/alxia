import { describe, expect, it } from 'bun:test';
import { setup } from '../../test/harness';
import { createOperators } from '../mongo/create-operators';

describe('revoke', () => {
	it('removes the operator, once', async () => {
		const { operators, owner, join } = setup();
		const { account: ada } = await owner();
		const bob = await join(ada, 'bob', 'admin');
		expect(await operators.revoke(ada, bob.operator.id)).toBe(true);
		expect(await operators.revoke(ada, bob.operator.id)).toBe(false);
		expect(await operators.roleOf(bob.account)).toBeNull();
	});

	it('takes an owner to do it', async () => {
		const { operators, owner, join } = setup();
		const ada = await owner();
		const bob = await join(ada.account, 'bob', 'admin');
		await expect(
			operators.revoke(bob.account, ada.operator.id),
		).rejects.toThrow('FORBIDDEN');
	});

	it('revokes the pending invitation of their address', async () => {
		const { operators, sent, owner, register } = setup();
		const { account: ada } = await owner();
		const bob = register('bob');
		await operators.invite(ada, { email: bob.email, role: 'admin' });
		const granted = await operators.grant({ email: bob.email, role: 'viewer' });
		await operators.revoke(ada, granted.id);
		expect(await operators.pending()).toEqual([]);
		await expect(
			operators.accept(sent[0]?.token as string, bob),
		).rejects.toThrow('INVITATION_INVALID');
	});

	it('is not undone by an invitation sent before it, to another address', async () => {
		const { operators, sent, owner, register, advance } = setup();
		const { account: ada } = await owner();
		const bob = register('bob', { email: 'bob@old.example' });
		const granted = await operators.grant({ email: bob.email, role: 'admin' });
		const moved = { ...bob, email: 'bob@new.example' };
		await operators.invite(ada, { email: moved.email, role: 'admin' });
		const token = sent[0]?.token as string;
		await expect(operators.accept(token, moved)).rejects.toThrow(
			'ALREADY_OPERATOR',
		);
		await operators.revoke(ada, granted.id);
		await expect(operators.accept(token, moved)).rejects.toThrow(
			'INVITATION_INVALID',
		);
		expect(await operators.roleOf(bob)).toBeNull();
		advance(61_000);
		await operators.invite(ada, { email: moved.email, role: 'viewer' });
		await operators.accept(sent[1]?.token as string, moved);
		expect(await operators.roleOf(bob)).toBe('viewer');
	});

	it('is not undone when the servers disagree on the time', async () => {
		const { options, operators, sent, owner, register, advance } = setup();
		// The server that invites is two seconds ahead of the one that revokes.
		const ahead = createOperators({
			...options,
			clock: () => new Date(options.clock().getTime() + 2000),
		});
		const { account: ada } = await owner();
		const bob = register('bob', { email: 'bob@old.example' });
		const granted = await operators.grant({ email: bob.email, role: 'admin' });
		const moved = { ...bob, email: 'bob@new.example' };
		await ahead.invite(ada, { email: moved.email, role: 'admin' });
		advance(1000);
		await operators.revoke(ada, granted.id);
		await expect(
			operators.accept(sent[0]?.token as string, moved),
		).rejects.toThrow('INVITATION_INVALID');
	});
});
