import { SignInLink } from "@/features/sign_in/SignInLink";

/** The way to sign in on the start page. A new visitor doesn't know yet what it's good for, so it says so. */
export function SignInNote() {
  return (
    <span className="sign-in-note">
      <SignInLink /> to track your progress across devices.
    </span>
  );
}
