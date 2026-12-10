export const SESSION_COOKIE = "activlead_session";

export function sessionCookieOptions(): {
  httpOnly: true;
  sameSite: "lax";
  secure: boolean;
  path: string;
  maxAge: number;
} {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: (process.env.APP_ORIGIN ?? "").startsWith("https://"),
    path: "/",
    maxAge: 60 * 60 * 12,
  };
}
