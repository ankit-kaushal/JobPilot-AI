import { io } from "next/cache";
import { connectDB } from "@/lib/mongodb/connection";
import { sanitizeMongoError } from "@/lib/mongodb/errors";

export async function GET() {
  await io();

  try {
    const connection = await connectDB();
    const connected = connection.connection.readyState === 1;
    return Response.json({
      ok: connected,
      database: connected ? "connected" : "unavailable",
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        database: "unavailable",
        message: sanitizeMongoError(error),
      },
      { status: 503 },
    );
  }
}
