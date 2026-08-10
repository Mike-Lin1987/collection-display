import "server-only";

import { env } from "cloudflare:workers";

export type ChatGPTUser = {
  id: string;
  email: string | null;
  fullName: string | null;
};

function decodeFullName(headers: Headers) {
  const value = headers.get("oai-authenticated-user-full-name");
  if (!value) return null;
  if (headers.get("oai-authenticated-user-full-name-encoding") !== "percent-encoded-utf-8") {
    return null;
  }

  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

export function getChatGPTUserFromHeaders(headers: Headers): ChatGPTUser | null {
  const id = headers.get("oai-authenticated-user-id")?.trim();
  if (!id) return null;

  return {
    id,
    email: headers.get("oai-authenticated-user-email")?.trim() || null,
    fullName: decodeFullName(headers),
  };
}

async function currentHeaders(request?: Request) {
  if (request) return request.headers;
  const { headers } = await import("next/headers");
  return new Headers(await headers());
}

export async function getChatGPTUser(request?: Request) {
  return getChatGPTUserFromHeaders(await currentHeaders(request));
}

export function getConfiguredOwnerId() {
  return env.OWNER_USER_ID?.trim() || null;
}

export async function isAdminAuthenticated(request?: Request) {
  const user = await getChatGPTUser(request);
  return Boolean(user && getConfiguredOwnerId() === user.id);
}

function safeReturnTo(value: string) {
  return value.startsWith("/") && !value.startsWith("//") ? value : "/admin/items/new";
}

export async function requireAdminPage(returnTo = "/admin/items/new") {
  const user = await getChatGPTUser();
  const { redirect } = await import("next/navigation");

  if (!user) {
    return redirect(`/signin-with-chatgpt?return_to=${encodeURIComponent(safeReturnTo(returnTo))}`);
  }

  const ownerId = getConfiguredOwnerId();
  if (!ownerId) return redirect("/admin/owner-setup");
  if (user.id !== ownerId) return redirect("/admin/not-authorized");

  return user;
}

export async function assertAdminApi(request?: Request) {
  const user = await getChatGPTUser(request);
  if (!user) {
    return Response.json({ error: "請先使用 ChatGPT 登入。" }, { status: 401 });
  }

  const ownerId = getConfiguredOwnerId();
  if (!ownerId) {
    return Response.json(
      { error: "收藏擁有者尚未完成設定。", code: "OWNER_NOT_CONFIGURED" },
      { status: 503 },
    );
  }
  if (user.id !== ownerId) {
    return Response.json({ error: "你沒有這個收藏館的管理權限。" }, { status: 403 });
  }

  return null;
}
