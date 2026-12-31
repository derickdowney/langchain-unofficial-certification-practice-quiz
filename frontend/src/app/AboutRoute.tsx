import { DeleteAccount } from "@/features/delete_account/DeleteAccount";
import { AboutPage } from "@/features/read_about/AboutPage";

/** Joins the page about the site to deleting an account, which is another slice. */
export function AboutRoute() {
  return <AboutPage deleteAccount={<DeleteAccount />} />;
}
