import { authMock, MOCK_USER } from "./auth-mock.server";
import { clavix } from "./clavix.server";

/** Who is signed in: what the pages show of them. */
export interface Identity {
  readonly name: string;
}

/** The signed-in user of the request, or null when nobody is. */
export async function identityOf(request: Request): Promise<Identity | null> {
  if (authMock) return { name: MOCK_USER };
  const user = await clavix.userOf(request);
  return user ? { name: String(user.claims.name ?? user.claims.sub) } : null;
}
