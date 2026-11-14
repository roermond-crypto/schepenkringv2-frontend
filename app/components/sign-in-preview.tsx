"use client";

import { ArrowRight, ArrowUpRight, Eye, EyeOff, LockKeyhole, LogIn, Mail, UserPlus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { adminHome } from "../admin-preview-data";
import { liveSite } from "../content";

const copy = {
  nl: {
    create: "Account aanmaken", signIn: "Inloggen", title: "Welkom terug aan boord.",
    notice: "Ontwerpvoorbeeld. Gebruik de live website om in te loggen op je account.",
    email: "E-mail", password: "Wachtwoord", hide: "Wachtwoord verbergen", show: "Wachtwoord tonen",
    dashboard: "Bekijk het adminvoorbeeld (Engels)", live: "Inloggen op de live website",
  },
  en: {
    create: "Create account", signIn: "Sign in", title: "Welcome back aboard.",
    notice: "Design preview. Sign in on the live website to access your account.",
    email: "Email", password: "Password", hide: "Hide password", show: "Show password",
    dashboard: "Open the admin dashboard preview", live: "Sign in on the live website",
  },
} as const;

export function SignInPreview({ locale = "nl" }: { locale?: keyof typeof copy }) {
  const [visible, setVisible] = useState(false);
  const text = copy[locale];

  return (
    <section className="account-login-card" aria-labelledby="login-title">
      <div className="account-auth-switch">
        <a href={`${liveSite}/${locale}/signup`}><UserPlus size={16} aria-hidden="true" />{text.create}</a>
        <span><LogIn size={16} aria-hidden="true" />{text.signIn}</span>
      </div>
      <h1 id="login-title">{text.title}</h1>
      <p className="account-preview-note">{text.notice}</p>
      <div className="account-fields">
        <label htmlFor="preview-email">{text.email}</label>
        <div className="account-field"><Mail size={17} aria-hidden="true" /><input id="preview-email" type="email" value="demo@example.test" readOnly /></div>
        <label htmlFor="preview-password">{text.password}</label>
        <div className="account-field">
          <LockKeyhole size={17} aria-hidden="true" />
          <input id="preview-password" type={visible ? "text" : "password"} value="demovoorbeeld" readOnly />
          <button type="button" aria-label={visible ? text.hide : text.show} aria-controls="preview-password" onClick={() => setVisible(!visible)}>
            {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          </button>
        </div>
      </div>
      <Link className="button account-primary" href={adminHome}>{text.dashboard}<ArrowRight size={17} aria-hidden="true" /></Link>
      <a className="account-live-link" href={`${liveSite}/${locale}/auth`}>{text.live}<ArrowUpRight size={17} aria-hidden="true" /></a>
    </section>
  );
}
