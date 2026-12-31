/**
 * Leads to WorkOS's page, by way of our server. It isn't React Router's `Link`, which would look for the address
 * among the pages of the site.
 */
export function SignInLink() {
  return <a href="/api/sign-in">Sign in</a>;
}
