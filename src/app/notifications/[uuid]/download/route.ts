import type { NextRequest } from "next/server";
import { fetchNotification, fileUrl } from "@/lib/public-api";

/* -------------------------------------------------------------------------- */
/*  GET /notifications/{uuid}/download                                         */
/*                                                                            */
/*  Streams a notification's PDF through the website so visitors never see    */
/*  the backend / storage URL. Sent as an attachment named after the          */
/*  notification title, which also makes it open reliably on mobile.          */
/* -------------------------------------------------------------------------- */

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ uuid: string }> },
) {
  const { uuid } = await ctx.params;

  const notification = await fetchNotification(uuid);
  if (!notification?.document) {
    return new Response("Document not found.", { status: 404 });
  }

  const upstream = await fetch(fileUrl(notification.document), { cache: "no-store" });
  if (!upstream.ok || !upstream.body) {
    return new Response("Document unavailable.", { status: 502 });
  }

  // ASCII fallback for old clients, RFC 5987 filename* for the real title.
  const name = `${notification.title.trim() || "notification"}.pdf`;
  const ascii = name.replace(/[^\x20-\x7E]/g, "_").replace(/["\\]/g, "");
  const disposition = `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;

  const headers = new Headers({
    "Content-Type": "application/pdf",
    "Content-Disposition": disposition,
    "Cache-Control": "public, max-age=300",
    "X-Content-Type-Options": "nosniff",
  });
  const length = upstream.headers.get("content-length");
  if (length) headers.set("Content-Length", length);

  return new Response(upstream.body, { headers });
}
