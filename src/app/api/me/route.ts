import { getVerifiedUser } from "@/lib/supabase/server";

export async function GET() {
  const user = await getVerifiedUser();
  const name = user?.user_metadata?.full_name || user?.user_metadata?.name;

  return Response.json({
    signedIn: Boolean(user),
    label: user ? (typeof name === "string" && name.trim() ? name.trim() : user.email ?? "Tài khoản") : null,
  }, { headers: { "Cache-Control": "private, no-store" } });
}
