import type { ReadDocumentOf } from '@softistx/mongo';
import { type ClientSession, ObjectId } from 'mongodb';
import type { Operator } from '../operators/operator';
import type { Store } from '../store/port';
import type { operatorsCollection } from './collections';
import type { Handles } from './handles';

type OperatorRows = Pick<
	Store<ClientSession>,
	| 'operatorOf'
	| 'operators'
	| 'operatorById'
	| 'operatorByEmail'
	| 'owners'
	| 'addOperator'
	| 'changeOperator'
	| 'removeOperator'
	| 'rememberRevocation'
	| 'revokedTurn'
>;

const toOperator = (
	found: ReadDocumentOf<typeof operatorsCollection>,
): Operator => ({
	id: found.id,
	issuer: found.issuer,
	subject: found.subject,
	email: found.email,
	name: found.name,
	role: found.role,
	createdAt: found.createdAt,
	updatedAt: found.updatedAt,
});

const orNull = (
	found: ReadDocumentOf<typeof operatorsCollection> | undefined,
): Operator | null => (found === undefined ? null : toOperator(found));

/** The operators and their revocations. */
export function operatorRows({
	operators,
	revocations,
}: Handles): OperatorRows {
	return {
		async operatorOf({ issuer, subject }, session) {
			const bound = operators.withSession(session);
			return orNull(await bound.findFirst({ issuer, subject }));
		},
		async operators() {
			const found = await operators.findMany({ sort: { createdAt: 1 } });
			return found.map(toOperator);
		},
		async operatorById(id, session) {
			return orNull(await operators.withSession(session).findById(id));
		},
		async operatorByEmail(email, session) {
			return orNull(await operators.withSession(session).findFirst({ email }));
		},
		async owners(session) {
			const found = await operators
				.withSession(session)
				.findMany({ filter: { role: 'owner' } });
			return found.map(toOperator);
		},
		async addOperator(row, session) {
			return toOperator(await operators.withSession(session).create(row));
		},
		async changeOperator(id, set, session) {
			return toOperator(await operators.withSession(session).update(id, set));
		},
		async removeOperator(id, session) {
			await operators
				.withSession(session)
				.deleteMany({ _id: new ObjectId(id) });
		},
		async rememberRevocation(
			{ issuer, subject },
			revokedAt,
			revokedTurn,
			session,
		) {
			const bound = revocations.withSession(session);
			const previous = await bound.findFirst({ issuer, subject });
			if (previous === undefined) {
				await bound.create({ issuer, subject, revokedAt, revokedTurn });
			} else {
				await bound.update(previous._id, { revokedAt, revokedTurn });
			}
		},
		async revokedTurn({ issuer, subject }, session) {
			const found = await revocations
				.withSession(session)
				.findFirst({ issuer, subject });
			return found?.revokedTurn ?? null;
		},
	};
}
