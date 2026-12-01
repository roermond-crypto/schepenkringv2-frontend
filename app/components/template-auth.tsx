import { SignIn } from "./sign-in";
import { IdentityEntry, type IdentityMode } from "./identity-entry";
import { AuthLayout, type AuthVisual } from "./auth-ui";
import type { Locale } from "../i18n";

/** Dedicated authentication page: /login, /signup/buyer, /verify-email, /invitations/accept, /forgot-password, /reset-password. */
export function TemplateAuth({ mode, locale = "nl" }: { mode?: IdentityMode; locale?: Locale }) {
  const visual: AuthVisual = !mode ? "login" : mode === "register" ? "buyer" : "account";
  return <AuthLayout locale={locale} visual={visual}>
    {mode ? <IdentityEntry key={mode} locale={locale} mode={mode} /> : <SignIn locale={locale} />}
  </AuthLayout>;
}
