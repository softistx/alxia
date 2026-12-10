import { Form, Link } from "react-router";
import { clavix } from "../clavix.server";
import { Welcome } from "../welcome/welcome";
import type { Route } from "./+types/home";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "New React Router App" },
    { name: "description", content: "Welcome to React Router!" },
  ];
}

export async function loader({ request }: Route.LoaderArgs) {
  const user = await clavix.userOf(request);
  return { name: user ? String(user.claims.name ?? user.claims.sub) : null };
}

export default function Home({ loaderData }: Route.ComponentProps) {
  const { name } = loaderData;
  return (
    <>
      <header className="flex items-center justify-end gap-4 p-4 text-sm">
        {name ? (
          <>
            <span>{name}</span>
            <Form method="post" action="/sign-out">
              <button type="submit" className="underline">
                Sign out
              </button>
            </Form>
          </>
        ) : (
          <Link to="/sign-in" reloadDocument className="underline">
            Sign in
          </Link>
        )}
      </header>
      <Welcome />
    </>
  );
}
