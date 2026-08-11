import { env } from "cloudflare:workers";
import { NextResponse } from "next/server";
import {
  createManagementSessionToken,
  MANAGEMENT_SESSION_COOKIE,
  MANAGEMENT_SESSION_SECONDS,
  hasValidManagementSession,
  passwordsMatch,
} from "@/lib/managementSession";
import {
  clearLoginFailures,
  loginIdentifier,
  loginRetryAfter,
  recordLoginFailure,
} from "@/lib/loginRateLimit";

export async function GET(request: Request) {
  const authenticated = Boolean(
    env.AI_SESSION_SECRET &&
      (await hasValidManagementSession(request, env.AI_SESSION_SECRET)),
  );
  return NextResponse.json({ authenticated });
}

export async function POST(request: Request) {
  if (!env.AI_MANAGEMENT_PASSWORD || !env.AI_SESSION_SECRET) {
    return NextResponse.json(
      { error: "管理者登入尚未完成設定。" },
      { status: 503 },
    );
  }

  const identifier = loginIdentifier(request);
  const retryAfter = await loginRetryAfter(identifier);
  if (retryAfter) {
    return NextResponse.json(
      { error: "登入嘗試次數過多，請稍後再試。" },
      { status: 429, headers: { "retry-after": String(retryAfter) } },
    );
  }

  const input = await request.json().catch(() => null);
  const password =
    input && typeof input === "object" && "password" in input && typeof input.password === "string"
      ? input.password
      : "";

  if (!(await passwordsMatch(password, env.AI_MANAGEMENT_PASSWORD))) {
    await recordLoginFailure(identifier);
    return NextResponse.json({ error: "管理密碼不正確。" }, { status: 401 });
  }

  await clearLoginFailures(identifier);

  const response = NextResponse.json({ authenticated: true });
  response.cookies.set(
    MANAGEMENT_SESSION_COOKIE,
    await createManagementSessionToken(env.AI_SESSION_SECRET),
    {
      httpOnly: true,
      secure: true,
      sameSite: "strict",
      path: "/",
      maxAge: MANAGEMENT_SESSION_SECONDS,
    },
  );
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set(MANAGEMENT_SESSION_COOKIE, "", {
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    path: "/",
    maxAge: 0,
  });
  return response;
}
