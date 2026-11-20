import { alxia } from '@softistx/alxia';

export const second = alxia().derive(() => ({ tenant: 'acme' }));

declare module '@softistx/alxia' {
	interface Register {
		context: typeof second;
	}
}
