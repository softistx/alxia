import { defineRoutes } from '@softistx/alxia';

export const todos = defineRoutes('/todos').get('/', ({ user, reply }) =>
	reply(200, user.id),
);
