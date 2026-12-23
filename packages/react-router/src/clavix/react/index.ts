/**
 * `@softistx/alxia-react-router/clavix/react`: the React side of a sign-in with
 * Clavix, on `@softistx/material`: the sign-in page's `ClavixNoticeAlert` and the
 * account page's `ManagedIdentityCard`. The server entry (`/clavix`) stays
 * React-free; this one imports `react` and `@softistx/material/components`.
 */

export {
	type ClavixAccountMessages,
	clavixAccountMessages,
	clavixAccountUrl,
} from '../account';
export {
	type ClavixAccountRow,
	ManagedIdentityCard,
	type ManagedIdentityCardProps,
} from './managed-identity-card';
export {
	ClavixNoticeAlert,
	type ClavixNoticeAlertProps,
	clavixNoticeReferenceOf,
} from './notice-alert';
