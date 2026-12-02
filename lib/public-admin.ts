import { cookies } from "next/headers";
import { isAdmin } from "./private-albums";

export const visitorViewCookie = "djz_visitor_view";

export async function isVisitorView() {
  return (await cookies()).get(visitorViewCookie)?.value === "1";
}

export async function isPublicAdmin() {
  return !await isVisitorView() && await isAdmin();
}
