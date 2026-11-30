import "server-only";
import { AccessToken } from "livekit-server-sdk";
import { env } from "@/config/env";
import type { Actor, Meeting } from "@/types/domain";

/** Issues a 2h LiveKit token scoped to ONE room. VERIFICATION: requires LIVEKIT_* (not verified without keys). */
export async function issueLiveKitToken(actor: Actor, meeting: Meeting) {
  const at = new AccessToken(env.livekitApiKey, env.livekitApiSecret, {
    identity: `${actor.role}-${actor.userId}`,
    name: actor.name,
    ttl: "2h",
    metadata: JSON.stringify({ role: actor.role }),
  });
  at.addGrant({ roomJoin: true, room: meeting.roomName, canPublish: true, canSubscribe: true, canPublishData: true });
  return { token: await at.toJwt(), url: env.livekitUrl, room: meeting.roomName };
}
