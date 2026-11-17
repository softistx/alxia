import {
	type ComponentType,
	createElement,
	Fragment,
	type ReactNode,
	useCallback,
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
	/** The flows or the sheet are still loading after an open. */
	readonly loading: boolean;
}

export interface HelpPanelProps {
	/** A dynamic import of the flows per language, called on the first open. */
	readonly load: () => Promise<HelpBundle>;
	/** A dynamic import of the sheet (default export), loaded with the flows. */
	readonly loadSheet: () => Promise<{
		readonly default: ComponentType<HelpPanelSheetProps>;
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
}

/**
 * The help button with its sheet, loaded lazily. The first open loads the
 * flows and the sheet's chunk together; a failure of either calls
 * `onLoadError` once, closes the panel and lets the next open retry; two opens
 * in a row never load twice. Headless: the button and the sheet are the app's
 * own components (`@softistx/material`'s `HelpButton` and `HelpSheet`, say).
 */
export function HelpPanel(props: HelpPanelProps): ReactNode {
	const { load, loadSheet, language, roles, renderButton, onLoadError } = props;
	const fallbackLanguage = props.fallbackLanguage ?? 'en';
	const [loaded, setLoaded] = useState<{
		readonly bundle: HelpBundle;
		readonly Sheet: ComponentType<HelpPanelSheetProps>;
	} | null>(null);
	const [open, setOpen] = useState(false);
	const loading = useRef(false);
	const onOpen = useCallback(() => {
		setOpen(true);
		if (loaded || loading.current) return;
		loading.current = true;
		Promise.all([load(), loadSheet()]).then(
			([bundle, sheet]) => {
				loading.current = false;
				setLoaded({ bundle, Sheet: sheet.default });
			},
			(error: unknown) => {
				loading.current = false;
				setOpen(false);
				onLoadError(error);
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
		renderButton({ onOpen, open, loading: open && !loaded }),
		loaded && help
			? createElement(loaded.Sheet, {
					help,
					roles,
					open,
					onOpenChange: setOpen,
				})
			: null,
	);
}
