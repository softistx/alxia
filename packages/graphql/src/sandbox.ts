/**
 * What `ide: 'apollo-sandbox'` gives `@graxia/graphiql`'s `apolloSandbox()`:
 * the page's title and the state the Sandbox opens with.
 */

export interface SandboxOptions {
	/** The page's title. `Sandbox Explorer` by default. */
	readonly title?: string;
	/** The operation the Sandbox opens with. */
	readonly initialDocument?: string;
	/** Headers every operation sends, shown and editable in the Sandbox. */
	readonly initialHeaders?: Readonly<Record<string, string>>;
	/** Whether the Sandbox polls the schema as it changes. On by default. */
	readonly pollForSchemaUpdates?: boolean;
	/** Whether operations send the browser's cookies: a session cookie. On by default. */
	readonly includeCookies?: boolean;
}
