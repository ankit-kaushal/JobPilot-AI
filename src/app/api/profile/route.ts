import { runApi } from "@/lib/api/respond";
import { getOwnerId } from "@/services/account/owner";
import { clearProfile, getProfile, updateProfile } from "@/services/profile/profile";

export async function GET() {
  return runApi(async () => getProfile(await getOwnerId()));
}

export async function PUT(request: Request) {
  const body = (await request.json()) as Record<string, unknown>;
  return runApi(async () => updateProfile(await getOwnerId(), body));
}

export async function DELETE() {
  return runApi(async () => clearProfile(await getOwnerId()));
}
