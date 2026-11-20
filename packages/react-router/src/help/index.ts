/**
 * `@softistx/alxia-react-router/help`: per-role flow docs (`docs/flows/*.md`) loaded
 * and validated at build time, `useHelpFlows`, which answers the flows
 * of the current screen in the shape of `@softistx/material`'s `HelpSheet`, the
 * lazy `HelpPanel` and the role guide's `useGuideRole`.
 * `react` and `react-router` are its only imports; the coverage check is
 * `@softistx/alxia-react-router/help/check` (Node and Bun only).
 */
export {
	type GuideRoleState,
	highestGuideRole,
	type UseGuideRoleOptions,
	useGuideRole,
} from './guide';
export {
	type HelpFlows,
	type LoadHelpFlowsOptions,
	loadHelpFlows,
} from './load';
export {
	type HelpBundle,
	HelpPanel,
	type HelpPanelButtonState,
	type HelpPanelProps,
	type HelpPanelSheetExtra,
	type HelpPanelSheetProps,
	type HelpPanelSheetPropsProp,
} from './panel';
export { FlowFormatError, type ParsedFlow, parseFlow } from './parse-flow';
export { useHelpFlows } from './react';
export { type HelpAnswer, resolveHelp } from './resolve';
export {
	CAPTURE_THEMES,
	CAPTURE_WIDTHS,
	type CaptureTheme,
	type CaptureWidth,
	captureFile,
	type HelpCapture,
	type HelpFlow,
	type HelpStep,
} from './types';
