import { authorizeRequest } from "@/lib/auth/authorization";
import { apiError, apiSuccess, databaseErrorResponse, readJsonObject } from "@/lib/http/json";
import { createStudentQuery, findFacultyForQuestion } from "@/lib/services/student-query";
import { parseStudentQuestion } from "@/lib/validation/backend";

export async function GET(request: Request) {
  const authorization = await authorizeRequest(["student"]);
  if (!authorization.ok) return authorization.response;

  const rawLimit = new URL(request.url).searchParams.get("limit");
  const limit = rawLimit === null ? 20 : Number(rawLimit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
    return apiError("limit must be an integer from 1 to 50.", 400, "invalid_limit");
  }

  const { data, error } = await authorization.actor.supabase
    .from("student_queries")
    .select("id, question, answer, matched_faculty_ids, created_at")
    .eq("student_profile_id", authorization.actor.user.id)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) return databaseErrorResponse(error);
  return apiSuccess({ queries: data });
}

export async function POST(request: Request) {
  const authorization = await authorizeRequest(["student"]);
  if (!authorization.ok) return authorization.response;

  const parsedBody = await readJsonObject(request);
  if (!parsedBody.ok) return parsedBody.response;

  const parsedQuestion = parseStudentQuestion(parsedBody.body);
  if (!parsedQuestion.ok) {
    return apiError(parsedQuestion.message, 400, "invalid_question");
  }

  const search = await findFacultyForQuestion(
    authorization.actor.supabase,
    parsedQuestion.value
  );
  if (!search.ok) return databaseErrorResponse(search.error);

  const result = await createStudentQuery(
    authorization.actor.supabase,
    authorization.actor.user.id,
    parsedQuestion.value,
    search.data
  );

  if (!result.ok) {
    if (result.error.code === "ai_not_configured") {
      return apiError("The AI service is not configured.", 503, result.error.code);
    }
    if (result.error.code === "ai_timeout" || result.error.code === "ai_unavailable") {
      return apiError("The AI service is temporarily unavailable.", 503, result.error.code);
    }
    if (result.error.code.startsWith("ai_")) {
      return apiError("The AI service could not answer this question.", 502, result.error.code);
    }
    return databaseErrorResponse(result.error);
  }

  return apiSuccess(
    {
      query: {
        id: result.data.id,
        question: result.data.question,
        answer: result.data.answer,
        matched_faculty_ids: result.data.matched_faculty_ids,
        created_at: result.data.created_at,
      },
      source: { faculty: search.source, answer: "gemini" },
    },
    201
  );
}
