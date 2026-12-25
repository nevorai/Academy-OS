import { expect, test } from "vitest";
import { joinPartners, partnerUrl, type RawPartners } from "./partners";

const raw = (over: Partial<RawPartners> = {}): RawPartners => ({
  partners: [
    { account_id: "a1", status: "active", created_at: "2026-12-25" },
    { account_id: "a2", status: "paused", created_at: "2026-12-25" },
  ],
  accounts: [
    { id: "a1", name: "Zed", status: "active" },
    { id: "a2", name: "Anu", status: "paused" },
  ],
  owners: [{ account_id: "a1", user_id: "u1" }],
  clients: [
    { account_id: "a1", customer_id: "c1" },
    { account_id: "a1", customer_id: "c2" },
    { account_id: "a1", customer_id: "c3" },
    { account_id: "a1", customer_id: "c4" },
    { account_id: "a2", customer_id: "c5" },
  ],
  customers: ["c1", "c2", "c3", "c4", "c5"].map((id) => ({ id, business_name: `Shop ${id}` })),
  builds: [
    { customer_id: "c1", external_ref: "t1", status: "live" },
    { customer_id: "c2", external_ref: "t2", status: "paused" },
    { customer_id: "c4", external_ref: "t4", status: "retired" },
  ],
  bills: [{ customer_id: "c3" }, { customer_id: "c1" }],
  people: new Map([["u1", { email: "zed@example.test", last: null }]]),
  ...over,
});
test("each partner has only their own clients of this app; ended ones and other apps' are left out", () => {
  const [anu, zed] = joinPartners(raw());
  expect(anu).toMatchObject({ name: "Anu", paused: true, email: null, clients: [] });
  expect(zed).toMatchObject({ name: "Zed", paused: false, email: "zed@example.test" });
  expect(zed!.clients.map((c) => [c.id, c.state, c.ref])).toEqual([
    ["c1", "on", "t1"],
    ["c2", "paused", "t2"],
    ["c3", "unpaid", null],
  ]);
});
test("a partner whose account is closed shows as paused even when the partner row says active", () => {
  expect(
    joinPartners(
      raw({
        accounts: [
          { id: "a1", name: "Zed", status: "paused" },
          { id: "a2", name: "Anu", status: "active" },
        ],
      }),
    ).every((p) => p.paused),
  ).toBe(true);
});
test("the link goes to that partner's page in the Nevorai dashboard", () => {
  expect(partnerUrl("a1")).toBe("https://dash.nevorai.com/partners/a1");
});
