import type { Context } from '../context';
import type { InvitationMessage } from '../ports';

/**
 * Hands the e-mail over for sending after the answer. Call it once the
 * transaction committed. A failed send is reported by name, never thrown:
 * neither the task nor the committed invitation fails.
 */
export function sendInvitation(
	context: Context,
	message: InvitationMessage,
): void {
	const report = (error: unknown) => {
		try {
			context.mail.failed({
				invitationId: message.invitationId,
				error: error instanceof Error ? error.name : 'unknown',
			});
		} catch {
			// The report itself failed: there is no one left to tell.
		}
	};
	try {
		context.background(async () => {
			try {
				await context.mail.invitation(message);
			} catch (error) {
				report(error);
			}
		});
	} catch (error) {
		report(error);
	}
}
