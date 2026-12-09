import type { User } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiError } from "@/lib/http/json";
import type { AppRole, Database } from "@/lib/supabase/database.types";

export type RequestActor = {
  supabase: SupabaseClient<Database>;
  user: User;
  profile: {
    id: string;
    full_name: string;
    role: AppRole;
  };
};

export type AuthorizationResult =
  | { ok: true; actor: RequestActor }
  | { ok: false; response: Response };

export async function authorizeRequest(
  allowedRoles?: readonly AppRole[]
): Promise<AuthorizationResult> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError) {
    const unauthenticated = authError.name === "AuthSessionMissingError";
    return {
      ok: false,
      response: unauthenticated
        ? apiError("Authentication required.", 401, "unauthenticated")
        : apiError("Authentication failed.", 401, "authentication_failed"),
    };
  }

  if (!user) {
    return {
      ok: false,
      response: apiError("Authentication required.", 401, "unauthenticated"),
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, full_name, role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    return {
      ok: false,
      response: apiError("Could not load the user profile.", 500, "profile_lookup_failed"),
    };
  }

  if (!profile) {
    return {
      ok: false,
      response: apiError("User profile not found.", 403, "profile_not_found"),
    };
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    return {
      ok: false,
      response: apiError("Insufficient permissions.", 403, "forbidden"),
    };
  }

  return {
    ok: true,
    actor: { supabase, user, profile },
  };
}
