import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Partner } from "@/lib/partners";

/** Nevorai's partners and the academies they brought. Platform admins only: checked here, on the server, before any partner table is read. */
export const listPartners = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Partner[] | null> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("platform_admins")
      .select("user_id")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!data) throw new Error("Forbidden: platform admin only");
    const { loadPartners } = await import("@/lib/partners-data.server");
    return loadPartners(supabaseAdmin, ["academy"]);
  });
