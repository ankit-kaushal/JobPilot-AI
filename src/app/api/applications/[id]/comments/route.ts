import { runApi } from "@/lib/api/respond";
import { getOwnerId } from "@/services/account/owner";
import {
  addApplicationComment,
  deleteApplicationComment,
} from "@/services/applications/applications";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const body = (await request.json().catch(() => ({}))) as {
    step?: unknown;
    text?: unknown;
  };
  return runApi(async () => addApplicationComment(await getOwnerId(), id, body));
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const url = new URL(request.url);
  const queryId = url.searchParams.get("commentId");
  const body = (await request.json().catch(() => ({}))) as { commentId?: unknown };
  const commentId = String(queryId ?? body.commentId ?? "");
  return runApi(async () =>
    deleteApplicationComment(await getOwnerId(), id, commentId),
  );
}
