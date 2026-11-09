/** An access gate: its middleware throws, so React Router skips every loader and renders the root's error boundary. */
export const middleware = [
	() => {
		throw new Response('Forbidden', { status: 403 });
	},
];

export default function Gated() {
	return <p>never rendered</p>;
}
