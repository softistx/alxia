import { test } from 'bun:test';
import {
	HelpPanel,
	type HelpPanelProps,
	type HelpPanelSheetProps,
} from './panel';

// Type-level checks (run by `tsc`): the sheet's extra props decide whether
// `sheetProps` is required, optional or absent.
declare const sheetWithItem: () => Promise<{
	default: (p: HelpPanelSheetProps & { item: string }) => null;
}>;
declare const sheetWithOptional: () => Promise<{
	default: (p: HelpPanelSheetProps & { item?: string }) => null;
}>;
declare const plainSheet: () => Promise<{
	default: (p: HelpPanelSheetProps) => null;
}>;
declare const narrowSheet: () => Promise<{
	default: (p: Pick<HelpPanelSheetProps, 'open'>) => null;
}>;
declare const base: Omit<HelpPanelProps, 'loadSheet' | 'sheetProps'>;

export const typeChecks = () => [
	HelpPanel({ ...base, loadSheet: sheetWithItem, sheetProps: { item: 'a' } }),
	// @ts-expect-error the sheet needs `item`
	HelpPanel({ ...base, loadSheet: sheetWithItem }),
	HelpPanel({
		...base,
		loadSheet: sheetWithItem,
		// @ts-expect-error `item` is a string
		sheetProps: { item: 1 },
	}),
	// all extras optional: `sheetProps` may be left out
	HelpPanel({ ...base, loadSheet: sheetWithOptional }),
	HelpPanel({
		...base,
		loadSheet: sheetWithOptional,
		sheetProps: { item: 'a' },
	}),
	HelpPanel({ ...base, loadSheet: plainSheet }),
	// @ts-expect-error a sheet without extra props takes no sheetProps
	HelpPanel({ ...base, loadSheet: plainSheet, sheetProps: { item: 'a' } }),
	// a sheet typed with fewer props than HelpPanelSheetProps still compiles
	HelpPanel({ ...base, loadSheet: narrowSheet }),
];

test('the type checks compile', () => {});
