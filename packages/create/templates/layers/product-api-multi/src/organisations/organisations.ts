import { GraphQLError } from "graphql";
import type {
  Db,
  OrganisationRecord,
  OrganisationView,
  Role,
  UserRecord,
} from "../store";
import { type Scoped, scoped } from "./scoped";

/** A refusal with the code the UI maps. */
export function refuse(code: string, message: string): never {
  throw new GraphQLError(message, { extensions: { code } });
}

/** The signed-in viewer, or a refusal: every operation starts here. */
export function requireViewer(viewer: UserRecord | null): UserRecord {
  if (viewer === null) refuse("UNAUTHENTICATED", "Sign in first");
  return viewer;
}

/** The viewer's role in an organisation, or null when they are not a member. */
export function roleOf(
  db: Db,
  organisationId: string,
  userId: string,
): Role | null {
  return db.memberships.get(organisationId)?.get(userId) ?? null;
}

/**
 * The guard of every tenant operation, called first: the organisation and its
 * scoped data, or a refusal. An unknown organisation and one the viewer is not
 * a member of are refused alike, so a caller learns nothing about which exist.
 */
export function requireMember(
  db: Db,
  viewer: UserRecord | null,
  organisationId: string,
): { organisation: OrganisationRecord; role: Role; scope: Scoped } {
  const user = requireViewer(viewer);
  const organisation = db.organisations.get(organisationId);
  const role = roleOf(db, organisationId, user.id);
  if (organisation === undefined || role === null) {
    refuse("ORGANISATION_NOT_FOUND", "No such organisation");
  }
  return { organisation, role, scope: scoped(db, organisationId) };
}

/** The organisations `userId` is a member of, with their role in each. */
export function organisationsOf(db: Db, userId: string): OrganisationView[] {
  const views: OrganisationView[] = [];
  for (const organisation of db.organisations.values()) {
    const role = roleOf(db, organisation.id, userId);
    if (role !== null) views.push({ ...organisation, role });
  }
  return views;
}

/** A new organisation, its creator its owner. */
export function createOrganisation(
  db: Db,
  viewer: UserRecord | null,
  name: string,
): OrganisationView {
  const user = requireViewer(viewer);
  const trimmed = name.trim();
  if (trimmed === "" || trimmed.length > 80) {
    refuse("BAD_USER_INPUT", "An organisation's name has 1 to 80 characters");
  }
  const organisation = { id: crypto.randomUUID(), name: trimmed };
  db.organisations.set(organisation.id, organisation);
  db.memberships.set(organisation.id, new Map([[user.id, "owner"]]));
  return { ...organisation, role: "owner" };
}
