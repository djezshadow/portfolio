"use server";

import { cookies } from "next/headers";
import { isAdmin } from "@/lib/private-albums";
import { visitorViewCookie } from "@/lib/public-admin";

export async function setVisitorView(enabled: boolean) {
  if (!await isAdmin()) throw new Error("No autorizado");
  const store = await cookies();
  store.set(visitorViewCookie, enabled === true ? "1" : "", {
    path: "/", httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    ...(enabled === true ? {} : { maxAge: 0 }),
  });
}
