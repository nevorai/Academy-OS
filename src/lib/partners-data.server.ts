import type { SupabaseClient } from "@supabase/supabase-js";
import { joinPartners, type Partner } from "@/lib/partners";

// The generated types cover the academy schema only; these tables are Nevorai's own (schema public).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DB = SupabaseClient<any, any, any>;
type Rows = Record<string, unknown>[];
type Answer = { data: unknown; error: unknown };
const rowsOf = (a: Answer): Rows => {
  if (a.error) throw new Error("partners: a read failed");
  return (a.data ?? []) as Rows;
};
/** Long id lists go in pieces, so the address of one read never gets too long. */
async function inPieces(
  ids: string[],
  read: (some: string[]) => PromiseLike<Answer>,
): Promise<Rows> {
  const parts: string[][] = [];
  for (let i = 0; i < ids.length; i += 100) parts.push(ids.slice(i, i + 100));
  return (await Promise.all(parts.map((p) => read(p)))).flatMap(rowsOf);
}

/** `products` = this app's keys in kz_products. null = could not be read just now. Nothing about ratios, costs or earnings is ever read here. */
export async function loadPartners(db: DB, products: string[]): Promise<Partner[] | null> {
  try {
    const pub = db.schema("public");
    const [partners, rows] = (
      await Promise.all([
        pub.from("kz_partners").select("account_id, status, created_at"),
        pub.from("kz_products").select("id").in("key", products),
      ])
    ).map(rowsOf);
    if (!partners.length) return [];
    const ids = partners.map((p) => String(p.account_id)),
      productIds = rows.map((p) => String(p.id));
    const [accounts, owners, clients] = await Promise.all([
      inPieces(ids, (x) => pub.from("kz_accounts").select("id, name, status").in("id", x)),
      inPieces(ids, (x) =>
        pub
          .from("kz_account_members")
          .select("account_id, user_id, created_at")
          .eq("role", "owner")
          .in("account_id", x)
          .order("created_at"),
      ),
      inPieces(ids, (x) =>
        pub.from("kz_partner_clients").select("customer_id, account_id").in("account_id", x),
      ),
    ]);
    const who = clients.map((c) => String(c.customer_id));
    const [customers, builds, bills, logins] = await Promise.all([
      inPieces(who, (x) => pub.from("kz_customers").select("id, business_name").in("id", x)),
      inPieces(who, (x) =>
        pub
          .from("kz_client_products")
          .select("customer_id, external_ref, status")
          .in("product_id", productIds)
          .in("customer_id", x),
      ),
      inPieces(who, (x) =>
        pub
          .from("kz_payment_requests")
          .select("customer_id")
          .in("product_key", products)
          .eq("status", "open")
          .is("replaced_by", null)
          .in("customer_id", x),
      ),
      Promise.all(
        [...new Set(owners.map((o) => String(o.user_id)))].map((id) =>
          db.auth.admin.getUserById(id),
        ),
      ),
    ]);
    const people = new Map(
      logins.flatMap((l) =>
        l.data?.user
          ? [
              [
                l.data.user.id,
                { email: l.data.user.email ?? null, last: l.data.user.last_sign_in_at ?? null },
              ] as const,
            ]
          : [],
      ),
    );
    return joinPartners({ partners, accounts, owners, clients, customers, builds, bills, people });
  } catch (e) {
    console.error("[partners]", e instanceof Error ? e.message : e);
    return null;
  }
}
