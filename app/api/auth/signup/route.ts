import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiError, apiSuccess, readJsonObject } from "@/lib/http/json";

export async function POST(request: Request) {
  const parsed = await readJsonObject(request);
  if (!parsed.ok) return parsed.response;

  const { email, password, full_name: fullName, role } = parsed.body;
  if (role !== undefined && role !== "student") {
    return apiError("New accounts can only be created with the student role.", 403, "invalid_role");
  }

  if (
    typeof email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    typeof password !== "string" ||
    password.length < 8 ||
    typeof fullName !== "string" ||
    fullName.trim().length < 1 ||
    fullName.trim().length > 120
  ) {
    return apiError(
      "Provide a valid email, a password of at least 8 characters, and a name up to 120 characters.",
      400,
      "invalid_signup"
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: { data: { full_name: fullName.trim() } },
  });

  if (error || !data.user) {
    return apiError(
      "Unable to create the account. Check the details and try again.",
      400,
      "signup_failed"
    );
  }

  return apiSuccess(
    {
      user: { id: data.user.id, email: data.user.email },
      role: "student",
      emailConfirmationRequired: data.session === null,
    },
    201
  );
}
