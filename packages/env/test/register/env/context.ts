import { alxia } from '@softistx/alxia';
import { env } from './env';

export const base = alxia().decorate({ env });

declare module '@softistx/alxia' {
	interface Register {
		context: typeof base;
	}
}
