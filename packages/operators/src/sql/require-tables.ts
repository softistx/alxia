import type { AnyTable } from '@softistx/sql';
import type { SqlDb } from './db';

/** Throws, naming the export, when the schema of `db` lacks one of the tables. */
export function requireTables(
	db: SqlDb,
	tables: Record<string, AnyTable>,
): void {
	for (const [name, table] of Object.entries(tables)) {
		if (!db.names.has(table)) {
			throw new Error(
				`alxia-operators: the table ${name} is not in the schema of the db: export it from your schema`,
			);
		}
	}
}
