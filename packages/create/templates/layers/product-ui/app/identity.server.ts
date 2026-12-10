import { authMock, MOCK_USER } from "./auth-mock.server";
import { clavix } from "./clavix.server";
import { type Identity, identityOfClaims } from "./identity-claims.server";

export type { Identity } from "./identity-claims.server";

/** The signed-in user of the request, or null when nobody is. */
export async function identityOf(request: Request): Promise<Identity | null> {
  if (authMock) {
    // No Clavix, so no picture: the avatar shows the initials.
    return {
      id: MOCK_USER,
      name: MOCK_USER,
      email: `${MOCK_USER}@example.test`,
      picture: null,
    };
  }
  const user = await clavix.userOf(request);
  return user ? identityOfClaims(user.claims) : null;
}
