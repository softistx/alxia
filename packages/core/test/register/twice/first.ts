import { alxia } from '@softistx/alxia';

export const first = alxia().derive(() => ({ user: 'ada' }));

declare module '@softistx/alxia' {
	interface Register {
		context: typeof first;
	}
}
