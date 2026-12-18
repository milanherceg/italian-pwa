import { createClient } from "@/lib/supabase/client";

export const PIN_EMAIL_DOMAIN = "pin.italiano.local";
const PIN_REGEX = /^\d{6}$/;
const USERNAME_REGEX = /^[a-z0-9._-]{3,24}$/;

export type PinAuthErrorCode =
  | "invalid_username"
  | "invalid_pin"
  | "invalid_credentials"
  | "username_taken"
  | "rate_limit"
  | "network"
  | "generic";

export type PinAuthResult =
  | { ok: true; username: string }
  | { ok: false; errorCode: PinAuthErrorCode };

export type ChangePinResult =
  | { ok: true }
  | { ok: false; errorCode: PinAuthErrorCode };

/**
 * Normalizes a user-entered nickname/username:
 * trims, lowercases, transliterates Croatian diacritics,
 * and keeps only `[a-z0-9._-]`.
 */
export function normalizePinUsername(raw: string): string {
  return raw
    .trim()
    .normalize("NFC")
    .toLowerCase()
    .replace(/č/g, "c")
    .replace(/ć/g, "c")
    .replace(/š/g, "s")
    .replace(/ž/g, "z")
    .replace(/đ/g, "dj")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9._-]/g, "");
}

export function isValidPinUsername(normalized: string): boolean {
  return USERNAME_REGEX.test(normalized);
}

export function isValidPin(pin: string): boolean {
  return PIN_REGEX.test(pin);
}

export function usernameToPinEmail(normalizedUsername: string): string {
  return `${normalizedUsername}@${PIN_EMAIL_DOMAIN}`;
}

export function pinToPassword(pin: string): string {
  return `PinSync_v1_${pin}_Italiano!`;
}

export function isPinAccount(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase().endsWith(`@${PIN_EMAIL_DOMAIN}`);
}

export function extractPinUsername(email?: string | null): string | null {
  if (!isPinAccount(email)) return null;
  const trimmed = email!.trim().toLowerCase();
  const atIndex = trimmed.indexOf("@");
  return atIndex > 0 ? trimmed.slice(0, atIndex) : null;
}

function mapSupabaseAuthError(error: unknown): PinAuthErrorCode {
  if (!error || typeof error !== "object") return "generic";

  const errObj = error as {
    message?: string;
    code?: string;
    status?: number;
  };
  const msg = (errObj.message ?? "").toLowerCase();
  const code = (errObj.code ?? "").toLowerCase();

  if (
    errObj.status === 429 ||
    code === "over_request_rate_limit" ||
    msg.includes("rate limit") ||
    msg.includes("too many requests")
  ) {
    return "rate_limit";
  }

  if (
    code === "user_already_exists" ||
    code === "email_exists" ||
    msg.includes("already registered") ||
    msg.includes("already exists")
  ) {
    return "username_taken";
  }

  if (
    code === "invalid_credentials" ||
    msg.includes("invalid login credentials") ||
    msg.includes("invalid credentials")
  ) {
    return "invalid_credentials";
  }

  if (
    msg.includes("fetch") ||
    msg.includes("network") ||
    msg.includes("failed to fetch") ||
    msg.includes("load failed")
  ) {
    return "network";
  }

  return "generic";
}

export async function signUpWithPin(
  username: string,
  pin: string
): Promise<PinAuthResult> {
  const normalized = normalizePinUsername(username);
  if (!isValidPinUsername(normalized)) {
    return { ok: false, errorCode: "invalid_username" };
  }
  if (!isValidPin(pin)) {
    return { ok: false, errorCode: "invalid_pin" };
  }

  try {
    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email: usernameToPinEmail(normalized),
      password: pinToPassword(pin),
      options: {
        data: {
          pin_username: normalized,
          auth_mode: "pin",
        },
      },
    });

    if (error) {
      return { ok: false, errorCode: mapSupabaseAuthError(error) };
    }

    // When email confirmation is enabled in Supabase, signUp for an existing
    // user returns an empty identities array instead of throwing an error.
    if (
      data.user &&
      Array.isArray(data.user.identities) &&
      data.user.identities.length === 0
    ) {
      return { ok: false, errorCode: "username_taken" };
    }

    return { ok: true, username: normalized };
  } catch (err) {
    return { ok: false, errorCode: mapSupabaseAuthError(err) };
  }
}

export async function signInWithPin(
  username: string,
  pin: string
): Promise<PinAuthResult> {
  const normalized = normalizePinUsername(username);
  if (!isValidPinUsername(normalized)) {
    return { ok: false, errorCode: "invalid_username" };
  }
  if (!isValidPin(pin)) {
    return { ok: false, errorCode: "invalid_pin" };
  }

  try {
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email: usernameToPinEmail(normalized),
      password: pinToPassword(pin),
    });

    if (error) {
      return { ok: false, errorCode: mapSupabaseAuthError(error) };
    }

    return { ok: true, username: normalized };
  } catch (err) {
    return { ok: false, errorCode: mapSupabaseAuthError(err) };
  }
}

export async function changePin(newPin: string): Promise<ChangePinResult> {
  if (!isValidPin(newPin)) {
    return { ok: false, errorCode: "invalid_pin" };
  }

  try {
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({
      password: pinToPassword(newPin),
    });

    if (error) {
      return { ok: false, errorCode: mapSupabaseAuthError(error) };
    }

    return { ok: true };
  } catch (err) {
    return { ok: false, errorCode: mapSupabaseAuthError(err) };
  }
}
