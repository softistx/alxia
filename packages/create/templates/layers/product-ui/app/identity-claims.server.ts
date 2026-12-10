/** Who is signed in: what the pages show of them. */
export interface Identity {
  /** The Clavix account id (`sub`). */
  readonly id: string;
  readonly name: string;
  readonly email: string | null;
  /**
   * The account's picture on this app's own origin (the `/media` relay), or
   * null when the id cannot name one. The avatar shows initials when the
   * account has no picture.
   */
  readonly picture: string | null;
}

/** The ids the picture relay accepts (alxia-react-router's `accountPictureRelay`). */
const ACCOUNT_ID = /^[A-Za-z0-9_-]{1,64}$/;

type Claims = Readonly<Record<string, unknown>>;

/**
 * The identity of an ID token's claims. The picture is relayed through
 * `/media/accounts/:id/picture?v=`, `v` being the account's last update so a
 * new picture is fetched again.
 */
export function identityOfClaims(claims: Claims): Identity {
  const id = String(claims["sub"] ?? "");
  const updated = Number(claims["updated_at"]);
  const version = Number.isSafeInteger(updated) && updated >= 0 ? updated : 0;
  const email = claims["email"];
  return {
    id,
    name: String(claims["name"] ?? id),
    email: typeof email === "string" && email !== "" ? email : null,
    picture: ACCOUNT_ID.test(id)
      ? `/media/accounts/${id}/picture?v=${version}`
      : null,
  };
}
