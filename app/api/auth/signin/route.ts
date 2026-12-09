import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiSuccess, readJsonObject } from "@/lib/http/json";

export async function POST(request: Request) {
  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;

  const { email, password } = parsed.body;
  if (
    typeof email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    typeof password !== "string" ||
    password.length === 0
  ) {
    return apiError("Provide a valid email and password.", 400, "invalid_signin");
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error || !data.user) {
    return apiError("Invalid email or password.", 401, "invalid_credentials");
  }

  return apiSuccess({
    user: { id: data.user.id, email: data.user.email },
  });
}
