const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Whether PostgreSQL reads `id` as a uuid; any other id names no row. */
export const isUuid = (id: string): boolean => UUID.test(id);
