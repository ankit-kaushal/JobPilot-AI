import { runApi } from "@/lib/api/respond";
import { getOwnerId } from "@/services/account/owner";
import { updatePreferences } from "@/services/profile/profile";

export async function PUT(request: Request) {
  const body = (await request.json()) as Record<string, unknown>;
  return runApi(async () => updatePreferences(await getOwnerId(), body));
}
