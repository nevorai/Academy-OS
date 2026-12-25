/**
 * Nevorai's partners as THIS app's admin sees them (read only). The people, their share and their money live in dash.nevorai.com > Partners
 * (Nevorai Kaizen, docs/partners.md); this reads the same tables with the server's key, so call it only after the platform admin check.
 * A client is "in this app" when billing opened it for them here, or when they have an unpaid bill for it.
 */
export type PartnerClient = {
  id: string;
  name: string;
  /** this app's own id for them, once it is open */ ref: string | null;
  state: "on" | "paused" | "unpaid";
};
export type Partner = {
  id: string;
  name: string;
  email: string | null;
  ownerId: string | null;
  lastSignInAt: string | null;
  paused: boolean;
  since: string;
  clients: PartnerClient[];
};

const DASH = "https://dash.nevorai.com";
export const partnerUrl = (id: string) => `${DASH}/partners/${id}`;
export const PARTNERS_URL = `${DASH}/partners`;

type Rows = Record<string, unknown>[];
export type RawPartners = {
  partners: Rows;
  accounts: Rows;
  owners: Rows;
  clients: Rows;
  customers: Rows;
  builds: Rows;
  bills: Rows;
  people: Map<string, { email: string | null; last: string | null }>;
};

/** Pure: puts the rows together. A client with nothing in this app is left out. */
export function joinPartners(r: RawPartners): Partner[] {
  const by = (rows: Rows, key: string, v: unknown) => rows.filter((x) => x[key] === v);
  return r.partners
    .map((p) => {
      const account = by(r.accounts, "id", p.account_id)[0];
      const ownerId =
        (by(r.owners, "account_id", p.account_id)[0]?.user_id as string | undefined) ?? null;
      const who = ownerId ? r.people.get(ownerId) : undefined;
      const clients = by(r.clients, "account_id", p.account_id).flatMap((c): PartnerClient[] => {
        const builds = by(r.builds, "customer_id", c.customer_id).filter(
          (b) => b.status !== "retired",
        );
        const build = builds.find((b) => b.status !== "paused") ?? builds[0];
        if (!build && !by(r.bills, "customer_id", c.customer_id).length) return [];
        const name = by(r.customers, "id", c.customer_id)[0]?.business_name;
        return [
          {
            id: String(c.customer_id),
            name: typeof name === "string" ? name : "Client",
            ref: typeof build?.external_ref === "string" ? build.external_ref : null,
            state: !build ? "unpaid" : build.status === "paused" ? "paused" : "on",
          },
        ];
      });
      return {
        id: String(p.account_id),
        name: String(account?.name ?? "Partner"),
        email: who?.email ?? null,
        ownerId,
        lastSignInAt: who?.last ?? null,
        paused: p.status !== "active" || account?.status !== "active",
        since: String(p.created_at),
        clients: clients.sort((a, b) => a.name.localeCompare(b.name)),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
