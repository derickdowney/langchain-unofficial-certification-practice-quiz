import { SITE_NAME, SITE_STATUS } from "@/shared/disclaimer";

/** The start page, right after signing in, until the server has said who it is. */
export function SigningIn() {
  return (
    <main>
      <h1 className="site-title">{SITE_NAME}</h1>
      <p className="site-status">{SITE_STATUS}</p>
      <p>Signing you in…</p>
    </main>
  );
}
