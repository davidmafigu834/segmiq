import assert from "node:assert/strict";
import test from "node:test";
import { listingAgentAfterSellerLink, ownSellerContactId, propertySellerView } from "../lib/real-estate/listing-seller";

test("another agent sees the listing without the seller, and the linker owns the property", () => {
  const hidden = propertySellerView({
    actorId: "agent-b",
    actorRole: "SALESPERSON",
    sellerOwnerId: "agent-a",
    sellerName: "Tendai Moyo",
    opportunityId: "opp-1",
    opportunityOwnerId: "agent-a",
  });
  assert.equal(hidden.seller, null);
  assert.equal(hidden.canAddSeller, false);

  const owner = propertySellerView({
    actorId: "agent-a",
    actorRole: "SALESPERSON",
    sellerOwnerId: "agent-a",
    sellerName: "Tendai Moyo",
    opportunityId: "opp-1",
    opportunityOwnerId: "agent-a",
  });
  assert.equal(owner.seller?.name, "Tendai Moyo");
  assert.equal(owner.canAddSeller, false);
  assert.equal(listingAgentAfterSellerLink("agent-a"), "agent-a");

  const manager = propertySellerView({
    actorId: "manager-1",
    actorRole: "CLIENT_MANAGER",
    sellerOwnerId: "agent-a",
    sellerName: "Tendai Moyo",
    opportunityId: "opp-1",
    opportunityOwnerId: "agent-a",
  });
  assert.equal(manager.seller?.name, "Tendai Moyo");
  assert.equal(manager.canAddSeller, false);
});

test("an open listing can take a seller, and a phone match stays on the same agent", () => {
  const open = propertySellerView({
    actorId: "agent-b",
    actorRole: "SALESPERSON",
    sellerOwnerId: null,
    sellerName: null,
    opportunityId: null,
    opportunityOwnerId: null,
  });
  assert.equal(open.canAddSeller, true);
  assert.equal(
    ownSellerContactId(
      [
        { id: "other", ownerId: "agent-a", phone: "0771111111" },
        { id: "mine", ownerId: "agent-b", phone: "077 222 2222" },
      ],
      "agent-b",
      "0772222222",
    ),
    "mine",
  );
  assert.equal(
    ownSellerContactId([{ id: "other", ownerId: "agent-a", phone: "0771111111" }], "agent-b", "0771111111"),
    null,
  );
});
