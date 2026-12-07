import { ownerAvatar } from "@/server/auth/profile";
import { signedIn } from "@/server/auth/sessions";

const securityHeaders = {
  "Cache-Control": "private, no-store",
  "Content-Security-Policy": "default-src 'none'; sandbox",
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff",
};

export async function GET() {
  try {
    if (!await signedIn()) return new Response(null, { status: 401, headers: securityHeaders });
    const avatar = await ownerAvatar();
    return avatar
      ? new Response(new Uint8Array(avatar.body), { headers: { ...securityHeaders, "Content-Type": avatar.mime } })
      : new Response(null, { status: 404, headers: securityHeaders });
  } catch {
    return new Response(null, { status: 503, headers: securityHeaders });
  }
}
