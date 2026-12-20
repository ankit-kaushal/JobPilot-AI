import { runApi } from "@/lib/api/respond";
import { getOwnerId } from "@/services/account/owner";
import {
  trackExtensionApplication,
  type TrackExtensionInput,
} from "@/services/applications/applications";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as TrackExtensionInput;
  return runApi(async () => trackExtensionApplication(await getOwnerId(), body));
}
