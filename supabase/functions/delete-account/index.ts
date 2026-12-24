import { createClient } from "npm:@supabase/supabase-js@2";
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
};
Deno.serve(async (req) => {
  const reply = (status: number) => new Response(null, { status, headers });
  if (req.method === "OPTIONS") return reply(204);
  if (req.method !== "POST") return reply(405);
  const token = req.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return reply(401);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const {
    data: { user },
    error,
  } = await admin.auth.getUser(token);
  if (error || !user) return reply(401);
  const result = await admin.auth.admin.deleteUser(user.id);
  return reply(result.error ? 500 : 204);
});
