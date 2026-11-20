/**
 * `@softistx/alxia-react-router/session/react`: the hooks of a page around the
 * session flows `/session` serves: signing out, a mail link's parameter,
 * posting a link or sign-in form, a one-code field and the step-up with the replay of the refused action. `react` and `react-router` are its only imports; it
 * shares nothing with the server side of `/session`.
 */

export {
	asksStepUp,
	confirmAnswerOf,
	dialogPropsOf,
	requestAnswerOf,
	type StepUpChannel,
	type StepUpDialogPhase,
	type StepUpDialogProps,
	type StepUpOptions,
	type StepUpReplayOptions,
	type StepUpRunnerOptions,
	stepUpDialogPhase,
	useStepUp,
	useStepUpReplay,
	useStepUpRunner,
} from './step-up';
export {
	type CodeField,
	type CodeSchema,
	useCodeField,
	useOnRefusal,
} from './use-code-field';
export {
	type LinkFragmentOptions,
	useLinkFragment,
} from './use-link-fragment';
export { type LinkParamOptions, useLinkParam } from './use-link-param';
export {
	type LinkAnswer,
	type LinkPostOptions,
	type LinkRefusal,
	refusalOf,
	useLinkPost,
} from './use-link-post';
export {
	SIGN_OUT_PATH,
	type SignOutCall,
	type SignOutOptions,
	signOutAfter,
	signOutBody,
	useSignOut,
} from './use-sign-out';
