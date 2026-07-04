"use server";

import { redirect } from "next/navigation";
import { createAdminSessionCookie, isValidAdminPassword } from "@/lib/auth";

export async function loginAction(formData: FormData) {
  const password = String(formData.get("password") || "");
  if (!isValidAdminPassword(password)) {
    redirect("/admin/login?error=1");
  }

  await createAdminSessionCookie();
  redirect("/admin/items/new");
}
