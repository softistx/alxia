import {
	type ComponentType,
	createElement,
	Fragment,
	type ReactNode,
	useCallback,
	useEffect,
	useRef,
	useState,
} from 'react';
import type { HelpFlows } from './load';

/** The flows of each language the app speaks, as `load` answers them. */
export type HelpBundle = Partial<Record<string, HelpFlows>>;

/** What `HelpPanel` hands the sheet it renders. */
export interface HelpPanelSheetProps {
	/** The flows in the viewer's language (`fallbackLanguage` when it has none). */
	readonly help: HelpFlows;
	/** The roles the viewer holds. */
	readonly roles: readonly string[];
	readonly open: boolean;
	readonly onOpenChange: (open: boolean) => void;
}

/** What `HelpPanel` hands `renderButton`. */
export interface HelpPanelButtonState {
	/** Call it when the button is pressed (or the help shortcut used). */
	readonly onOpen: () => void;
	readonly open: boolean;
	/** Opened, and the flows or the sheet are not there yet. */
	readonly loading: boolean;
}

/** The props a sheet takes beyond `HelpPanelSheetProps`. */
export type HelpPanelSheetExtra<Sheet extends HelpPanelSheetProps> = Omit<
	Sheet,
	keyof HelpPanelSheetProps
>;

/**
 * The `sheetProps` prop: absent when the sheet takes no extra props, optional
 * when all its extras are optional, required otherwise.
 */
export type HelpPanelSheetPropsProp<Sheet extends HelpPanelSheetProps> = [
	keyof HelpPanelSheetExtra<Sheet>,
] extends [never]
	? { readonly sheetProps?: undefined }
	: Record<never, never> extends HelpPanelSheetExtra<Sheet>
		? { readonly sheetProps?: HelpPanelSheetExtra<Sheet> }
		: { readonly sheetProps: HelpPanelSheetExtra<Sheet> };

export type HelpPanelProps<
	Sheet extends HelpPanelSheetProps = HelpPanelSheetProps,
> = {
	/** A dynamic import of the flows per language, called on the first open. */
	readonly load: () => Promise<HelpBundle>;
	/** A dynamic import of the sheet (default export), loaded with the flows. */
	readonly loadSheet: () => Promise<{
		readonly default: ComponentType<Sheet>;
	}>;
	/** The viewer's language. */
	readonly language: string;
	/** The language used when `language` has no flows. Defaults to `'en'`. */
	readonly fallbackLanguage?: string;
	/** The roles the viewer holds. With none, nothing is rendered. */
	readonly roles: readonly string[];
	/** The help button; it calls `onOpen`. */
	readonly renderButton: (state: HelpPanelButtonState) => ReactNode;
	/** Called once per failed load (show a toast); the next open retries. */
	readonly onLoadError: (error: unknown) => void;
} & HelpPanelSheetPropsProp<Sheet>;

/**
 * The help button with its sheet, loaded lazily. The first open loads the
 * flows and the sheet's chunk together; a failure of either calls
 * `onLoadError` once, closes the panel and lets the next open retry; two opens
 * in a row never load twice. Headless: the button and the sheet are the app's
 * own components (`@softistx/material`'s `HelpButton` and `HelpSheet`, say). A bundle with
 * neither `language` nor `fallbackLanguage` leaves the panel on `loading`.
 *
 * `sheetProps` hands the sheet data of the app (the current record, say),
 * typed by the sheet's own props: the sheet receives it next to `help`,
 * `roles`, `open` and `onOpenChange`, which it cannot override, and it follows
 * the value of every render.
 */
export function HelpPanel<
	Sheet extends HelpPanelSheetProps = HelpPanelSheetProps,
>(props: HelpPanelProps<Sheet>): ReactNode {
	const { load, loadSheet, language, roles, renderButton, onLoadError } = props;
	const fallbackLanguage = props.fallbackLanguage ?? 'en';
	const [loaded, setLoaded] = useState<{
		readonly bundle: HelpBundle;
		readonly Sheet: ComponentType<Sheet>;
	} | null>(null);
	const [open, setOpen] = useState(false);
	const loading = useRef(false);
	const mounted = useRef(true);
	useEffect(() => {
		mounted.current = true;
		return () => {
			mounted.current = false;
		};
	}, []);
	const onOpen = useCallback(() => {
		setOpen(true);
		if (loaded || loading.current) return;
		loading.current = true;
		// Started in a microtask, so a `load` that throws at once is a failure
		// too, not an error that leaves `loading` set for good.
		Promise.resolve()
			.then(() => Promise.all([load(), loadSheet()]))
			.then(([bundle, sheet]) => {
				if (sheet.default == null) {
					throw new Error(
						'HelpPanel: `loadSheet` must resolve a module with a default export',
					);
				}
				return { bundle, Sheet: sheet.default };
			})
			.then(
				(next) => {
					loading.current = false;
					if (mounted.current) setLoaded(next);
				},
				(error: unknown) => {
					loading.current = false;
					if (!mounted.current) return;
					setOpen(false);
					try {
						onLoadError(error);
					} catch {
						// A failing reporter must not leave the panel stuck.
					}
				},
			);
	}, [loaded, load, loadSheet, onLoadError]);
	if (roles.length === 0) return null;
	const help = loaded
		? (loaded.bundle[language] ?? loaded.bundle[fallbackLanguage])
		: undefined;
	return createElement(
		Fragment,
		null,
		renderButton({ onOpen, open, loading: open && !help }),
		loaded && help
			? createElement(loaded.Sheet, {
					...props.sheetProps,
					help,
					roles,
					open,
					onOpenChange: setOpen,
				} as unknown as Sheet) // TS cannot see that the spread of `Extra` completes `Sheet`
			: null,
	);
}
