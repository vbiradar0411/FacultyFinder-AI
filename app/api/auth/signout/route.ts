import { apiError, apiSuccess } from "@/lib/http/json";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });

  if (error) {
    return apiError("Could not end the session.", 500, "signout_failed");
  }

  return apiSuccess({ signedOut: true });
}
