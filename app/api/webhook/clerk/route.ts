import { headers } from "next/headers";
import { NextResponse } from "next/server";

/**
 * Clerk Webhook Handler (Next.js App Router)
 * Listens for user lifecycle events (user.created, user.updated, user.deleted)
 * and synchronizes with the DevSphere KV metadata and credits engine.
 */
export async function POST(req: Request) {
  const WEBHOOK_SECRET = process.env.CLERK_WEBHOOK_SECRET;

  if (!WEBHOOK_SECRET) {
    console.warn("Missing CLERK_WEBHOOK_SECRET in environment");
  }

  // Get the headers
  const headerPayload = await headers();
  const svix_id = headerPayload.get("svix-id");
  const svix_timestamp = headerPayload.get("svix-timestamp");
  const svix_signature = headerPayload.get("svix-signature");

  // If there are no svix headers, error out
  if (!svix_id || !svix_timestamp || !svix_signature) {
    return new NextResponse("Error: Missing Svix headers", {
      status: 400,
    });
  }

  // Get the body
  const payload = await req.json();
  const eventType = payload?.type;

  console.log(`[Clerk Webhook] Received event: ${eventType}`);

  // Handle user creation: initialize 50 credits in KV
  if (eventType === "user.created") {
    const { id, email_addresses } = payload.data;
    const primaryEmail = email_addresses?.[0]?.email_address;
    console.log(`[Clerk Webhook] User created: ${id} (${primaryEmail})`);
    
    // Forward to Cloudflare Worker to persist in KV
    const workerUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8787";
    try {
      await fetch(`${workerUrl}/api/webhooks/clerk`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "svix-id": svix_id,
          "svix-timestamp": svix_timestamp,
          "svix-signature": svix_signature,
        },
        body: JSON.stringify(payload),
      });
    } catch (err) {
      console.warn("Worker forwarding skipped in local dev mode:", err);
    }
  }

  return NextResponse.json({ success: true, event: eventType });
}
