import { organizationClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  // This site's own address: app/api/auth passes requests on to the API.
  baseURL: `${typeof window === "undefined" ? "http://localhost:3000" : window.location.origin}/api/auth`,
  plugins: [organizationClient()],
});

export const { useSession, signIn, signUp, signOut, organization } =
  authClient;