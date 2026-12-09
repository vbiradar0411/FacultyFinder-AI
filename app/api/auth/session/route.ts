import { authorizeRequest } from "@/lib/auth/authorization";
import { apiSuccess } from "@/lib/http/json";

export async function GET() {
  const result = await authorizeRequest();
  if (!result.ok) return result.response;

  return apiSuccess({
    user: {
      id: result.actor.user.id,
      email: result.actor.user.email,
    },
    profile: result.actor.profile,
  });
}
