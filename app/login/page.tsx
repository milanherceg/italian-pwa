"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { PinInput } from "@/components/auth/PinInput";
import { useSettings } from "@/components/providers/SettingsProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  isValidPin,
  isValidPinUsername,
  normalizePinUsername,
  signInWithPin,
  signUpWithPin,
  type PinAuthErrorCode,
} from "@/lib/auth/pin-auth";
import { useTranslation } from "@/lib/i18n/useTranslation";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

type AuthMethod = "pin" | "email";
type PinMode = "signin" | "signup";

export default function LoginPage() {
  const router = useRouter();
  const { t, lang } = useTranslation();
  const { updateSetting } = useSettings();

  const [authMethod, setAuthMethod] = React.useState<AuthMethod>("pin");
  const [pinMode, setPinMode] = React.useState<PinMode>("signin");

  // PIN Sync state
  const [username, setUsername] = React.useState("");
  const [pin, setPin] = React.useState("");
  const [confirmPin, setConfirmPin] = React.useState("");

  // Email fallback state
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");

  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const mapErrorMessage = React.useCallback(
    (code: PinAuthErrorCode): string => {
      switch (code) {
        case "invalid_username":
          return t.auth.errorInvalidUsername;
        case "invalid_pin":
          return t.auth.errorIncompletePin;
        case "invalid_credentials":
          return t.auth.errorInvalidCredentials;
        case "username_taken":
          return t.auth.errorUsernameTaken;
        case "rate_limit":
          return t.auth.errorRateLimit;
        case "network":
          return t.auth.errorNetwork;
        default:
          return t.auth.errorGeneric;
      }
    },
    [t]
  );

  const switchPinMode = (nextMode: PinMode) => {
    setPinMode(nextMode);
    setErrorMessage(null);
    setConfirmPin("");
  };

  const switchAuthMethod = (nextMethod: AuthMethod) => {
    setAuthMethod(nextMethod);
    setErrorMessage(null);
  };

  const handlePinSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    setErrorMessage(null);
    const normalized = normalizePinUsername(username);
    if (!isValidPinUsername(normalized)) {
      setErrorMessage(t.auth.errorInvalidUsername);
      return;
    }

    if (!isValidPin(pin)) {
      setErrorMessage(t.auth.errorIncompletePin);
      return;
    }

    if (pinMode === "signup") {
      if (!isValidPin(confirmPin)) {
        setErrorMessage(t.auth.errorIncompletePin);
        return;
      }
      if (pin !== confirmPin) {
        setErrorMessage(t.auth.errorPinMismatch);
        return;
      }
    }

    setSubmitting(true);
    try {
      const result =
        pinMode === "signup"
          ? await signUpWithPin(normalized, pin)
          : await signInWithPin(normalized, pin);

      if (!result.ok) {
        setErrorMessage(mapErrorMessage(result.errorCode));
        setSubmitting(false);
        return;
      }

      router.refresh();
      router.push("/today");
    } catch {
      setErrorMessage(t.auth.errorGeneric);
      setSubmitting(false);
    }
  };

  const handleEmailSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorMessage(error.message);
        setSubmitting(false);
        return;
      }

      router.refresh();
      router.push("/today");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : t.auth.errorGeneric
      );
      setSubmitting(false);
    }
  };

  return (
    <div
      className="relative flex min-h-dvh flex-col items-center justify-center bg-background px-5 py-10 text-foreground"
      style={{
        paddingTop: "max(2.5rem, env(safe-area-inset-top, 0px))",
        paddingBottom: "max(2.5rem, env(safe-area-inset-bottom, 0px))",
      }}
    >
      {/* Subtle Language Switcher */}
      <div
        className="absolute right-4 top-4 flex items-center rounded-full border border-border/80 bg-card/80 p-0.5 shadow-xs backdrop-blur-xs"
        style={{
          top: "max(1rem, env(safe-area-inset-top, 0px))",
        }}
      >
        {(["hr", "en"] as const).map((code) => {
          const active = lang === code;
          return (
            <button
              key={code}
              type="button"
              aria-pressed={active}
              onClick={() => updateSetting("nativeLanguage", code)}
              className={cn(
                "min-h-8 min-w-9 rounded-full px-2.5 text-xs font-semibold uppercase tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {code}
            </button>
          );
        })}
      </div>

      <div className="flex w-full max-w-sm flex-col gap-5">
        {/* Editorial Brand Mark */}
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 font-serif text-2xl font-semibold italic text-primary ring-1 ring-primary/15">
            I
          </span>
          <h1 className="inline-flex items-center gap-1.5 font-serif text-3xl font-semibold tracking-tight text-foreground">
            Italiano
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-primary"
            />
          </h1>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Studio · CEFR A1–B2
          </p>
        </div>

        {authMethod === "pin" ? (
          <Card className="border-border/80 shadow-sm">
            <CardHeader className="gap-2">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="accent" className="gap-1.5">
                  <ShieldCheck aria-hidden="true" className="size-3.5" />
                  <span>{t.auth.pinBadge}</span>
                </Badge>
              </div>
              <CardTitle className="font-serif text-xl">
                {t.auth.pinTitle}
              </CardTitle>
              <CardDescription>{t.auth.pinSubtitle}</CardDescription>

              {/* Segmented Toggle: Sign In vs Create Profile */}
              <div
                role="tablist"
                aria-label={t.auth.pinTitle}
                className="mt-1 grid grid-cols-2 gap-1 rounded-xl border border-border/80 bg-secondary p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={pinMode === "signin"}
                  onClick={() => switchPinMode("signin")}
                  className={cn(
                    "min-h-10 rounded-lg px-3 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    pinMode === "signin"
                      ? "bg-card text-primary shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {t.auth.tabSignIn}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={pinMode === "signup"}
                  onClick={() => switchPinMode("signup")}
                  className={cn(
                    "min-h-10 rounded-lg px-3 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    pinMode === "signup"
                      ? "bg-card text-primary shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {t.auth.tabCreateProfile}
                </button>
              </div>
            </CardHeader>

            <CardContent>
              <form
                onSubmit={handlePinSubmit}
                className="flex flex-col gap-4"
                noValidate
              >
                {errorMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
                  >
                    <AlertCircle
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0"
                    />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="pin-username"
                    className="text-xs font-medium text-foreground"
                  >
                    {t.auth.usernameLabel}
                  </label>
                  <input
                    id="pin-username"
                    name="username"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="next"
                    required
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder={t.auth.usernamePlaceholder}
                    className="min-h-12 w-full rounded-xl border border-border bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  {pinMode === "signup" && (
                    <p className="text-[11px] text-muted-foreground">
                      {t.auth.usernameHint}
                    </p>
                  )}
                </div>

                <PinInput
                  id="pin-code"
                  value={pin}
                  onChange={(val) => {
                    setPin(val);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  label={t.auth.pinLabel}
                  showPinLabel={t.auth.showPin}
                  hidePinLabel={t.auth.hidePin}
                  digitAriaTemplate={t.auth.pinDigitAria}
                  autoComplete={
                    pinMode === "signup" ? "new-password" : "current-password"
                  }
                  disabled={submitting}
                />

                {pinMode === "signup" && (
                  <>
                    <PinInput
                      id="pin-confirm"
                      value={confirmPin}
                      onChange={(val) => {
                        setConfirmPin(val);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      label={t.auth.confirmPinLabel}
                      showPinLabel={t.auth.showPin}
                      hidePinLabel={t.auth.hidePin}
                      digitAriaTemplate={t.auth.pinDigitAria}
                      autoComplete="new-password"
                      disabled={submitting}
                    />
                    <p className="rounded-xl border border-border/70 bg-secondary/60 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                      {t.auth.createProfileNote}
                    </p>
                  </>
                )}

                <Button
                  type="submit"
                  size="lg"
                  disabled={submitting}
                  className="mt-1 min-h-12 w-full"
                >
                  {submitting ? (
                    <>
                      <Loader2 aria-hidden="true" className="animate-spin" />
                      <span>
                        {pinMode === "signup"
                          ? t.auth.creatingProfileButton
                          : t.auth.signingInButton}
                      </span>
                    </>
                  ) : pinMode === "signup" ? (
                    <>
                      <UserPlus aria-hidden="true" />
                      <span>{t.auth.createProfileButton}</span>
                    </>
                  ) : (
                    <>
                      <Lock aria-hidden="true" />
                      <span>{t.auth.signInButton}</span>
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        ) : (
          <Card className="border-border/80 shadow-sm">
            <CardHeader className="gap-1.5">
              <CardTitle className="font-serif text-xl">
                {t.auth.emailTitle}
              </CardTitle>
              <CardDescription>{t.auth.emailSubtitle}</CardDescription>
            </CardHeader>

            <CardContent>
              <form
                onSubmit={handleEmailSubmit}
                className="flex flex-col gap-4"
              >
                {errorMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs text-destructive"
                  >
                    <AlertCircle
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0"
                    />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="login-email"
                    className="text-xs font-medium text-foreground"
                  >
                    {t.auth.emailLabel}
                  </label>
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tu@esempio.it"
                    className="min-h-12 w-full rounded-xl border border-border bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="login-password"
                    className="text-xs font-medium text-foreground"
                  >
                    {t.auth.passwordLabel}
                  </label>
                  <input
                    id="login-password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="min-h-12 w-full rounded-xl border border-border bg-background px-3.5 text-base text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </div>

                <Button
                  type="submit"
                  size="lg"
                  disabled={submitting}
                  className="mt-1 min-h-12 w-full"
                >
                  {submitting ? (
                    <>
                      <Loader2 aria-hidden="true" className="animate-spin" />
                      <span>{t.auth.signingInButton}</span>
                    </>
                  ) : (
                    <>
                      <Lock aria-hidden="true" />
                      <span>{t.auth.emailSignInButton}</span>
                    </>
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Secondary Auth Option Toggle */}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() =>
              switchAuthMethod(authMethod === "pin" ? "email" : "pin")
            }
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {authMethod === "pin" ? (
              <>
                <Mail aria-hidden="true" className="size-3.5" />
                <span>{t.auth.switchToEmail}</span>
              </>
            ) : (
              <>
                <ShieldCheck aria-hidden="true" className="size-3.5" />
                <span>{t.auth.switchToPin}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
