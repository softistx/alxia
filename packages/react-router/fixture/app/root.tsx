import { alxiaOf } from '@softistx/alxia-react-router';
import {
	CspNonceMeta,
	InlineScript,
	useNonce,
} from '@softistx/alxia-react-router/document';
import { type ReactNode, useEffect, useRef, ViewTransition } from 'react';
import {
	isRouteErrorResponse,
	Links,
	type LoaderFunctionArgs,
	Meta,
	Outlet,
	Scripts,
	ScrollRestoration,
	useLocation,
	useMatches,
	useRouteError,
} from 'react-router';

/** The request's language, resolved by the fixture's base (`x-lang`, else `en`). */
export function loader({ context }: LoaderFunctionArgs) {
	return { language: alxiaOf(context).language };
}

export function Layout({ children }: { children: ReactNode }) {
	const nonce = useNonce();
	// `useRouteLoaderData` is undefined once the root errored: the matches still carry what the entry filled in.
	const data = useMatches().find((m) => m.id === 'root')?.loaderData as
		| { language?: string }
		| undefined;
	return (
		<html lang={data?.language ?? 'en'}>
			<head>
				<meta charSet="utf-8" />
				<InlineScript code="document.documentElement.dataset.booted='1'" />
				<CspNonceMeta />
				<Meta />
				<Links nonce={nonce} />
			</head>
			<body>
				{children}
				<ScrollRestoration nonce={nonce} />
				<Scripts nonce={nonce} />
			</body>
		</html>
	);
}

export default function App() {
	const { pathname } = useLocation();
	const shown = useRef(pathname);
	useEffect(() => {
		shown.current = pathname;
	}, [pathname]);
	return (
		<ViewTransition update={shown.current === pathname ? 'none' : 'auto'}>
			<Outlet />
		</ViewTransition>
	);
}

export function ErrorBoundary() {
	const error = useRouteError();
	const message = isRouteErrorResponse(error)
		? `${error.status} ${error.data}`
		: error instanceof Error
			? error.message
			: 'unknown';
	return (
		<main>
			<h1>Oops</h1>
			<p id="error">{message}</p>
		</main>
	);
}
