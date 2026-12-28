import type { Context } from '../context';
import type { InvitationMessage } from '../ports';

/**
 * Hands the e-mail over for sending after the answer. Call it once the
 * transaction committed. A failed send is reported by name, never thrown:
 * neither the task nor the committed invitation fails.
 */
export function sendInvitation<Tx>(
	context: Context<Tx>,
	message: InvitationMessage,
): void {
	const report = async (error: unknown) => {
		try {
			await context.mail.failed({
				invitationId: message.invitationId,
				error: error instanceof Error ? error.name : 'unknown',
			});
		} catch {
			// The report itself failed: there is no one left to tell.
		}
	};
	// An async function turns a throw of `background`, or its rejection, into one.
	const run = async () =>
		context.background(async () => {
			try {
				await context.mail.invitation(message);
			} catch (error) {
				await report(error);
			}
		});
	void run().catch(report);
}
