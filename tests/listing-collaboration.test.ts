import assert from "node:assert/strict";
import test from "node:test";
import { buyerIdsForListing, listingCollaborationOffer } from "../lib/real-estate/listing-collaboration";

test("an agent with a buyer for another agent's listing can request collaboration", () => {
  const buyers = buyerIdsForListing({
    actorSearchIds: ["search-a", "search-b"],
    viewingSearchIds: ["search-a"],
    interestedSearchIds: [],
    matchedSearchIds: ["search-b"],
  });
  const offer = listingCollaborationOffer({
    actorId: "agent-b",
    actorRole: "SALESPERSON",
    listingAgentId: "agent-a",
    ownBuyerIds: buyers,
    requestedBuyerIds: [],
  });
  assert.deepEqual(offer.buyerIds, ["search-a", "search-b"]);
  assert.equal(offer.canRequest, true);
  assert.equal(offer.waiting, false);
});

test("a buyer who is not for this listing does not open a collaboration request", () => {
  const buyers = buyerIdsForListing({
    actorSearchIds: ["search-other"],
    viewingSearchIds: [],
    interestedSearchIds: [],
    matchedSearchIds: [],
  });
  const offer = listingCollaborationOffer({
    actorId: "agent-b",
    actorRole: "SALESPERSON",
    listingAgentId: "agent-a",
    ownBuyerIds: buyers,
    requestedBuyerIds: [],
  });
  assert.equal(offer.canRequest, false);
});

test("the listing agent cannot request collaboration on their own listing", () => {
  const offer = listingCollaborationOffer({
    actorId: "agent-a",
    actorRole: "SALESPERSON",
    listingAgentId: "agent-a",
    ownBuyerIds: ["search-a"],
    requestedBuyerIds: [],
  });
  assert.equal(offer.canRequest, false);
  assert.deepEqual(offer.buyerIds, []);
});

test("a request already sent stays with the listing agent until they review it", () => {
  const offer = listingCollaborationOffer({
    actorId: "agent-b",
    actorRole: "SALESPERSON",
    listingAgentId: "agent-a",
    ownBuyerIds: ["search-a", "search-b"],
    requestedBuyerIds: ["search-a"],
  });
  assert.equal(offer.waiting, true);
  assert.deepEqual(offer.buyerIds, ["search-b"]);
  assert.equal(offer.canRequest, true);
});
