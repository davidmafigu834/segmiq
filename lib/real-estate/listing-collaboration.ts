/** A salesperson may ask to collaborate only when they have their own buyer for someone else's listing. */

export function buyerIdsForListing(input: {
  actorSearchIds: readonly string[];
  viewingSearchIds: readonly string[];
  interestedSearchIds: readonly string[];
  matchedSearchIds: readonly string[];
}): string[] {
  const tied = new Set([...input.viewingSearchIds, ...input.interestedSearchIds, ...input.matchedSearchIds]);
  return input.actorSearchIds.filter((id, index, all) => tied.has(id) && all.indexOf(id) === index);
}

export function listingCollaborationOffer(input: {
  actorId: string;
  actorRole: string;
  listingAgentId: string | null;
  ownBuyerIds: readonly string[];
  requestedBuyerIds: readonly string[];
}): { canRequest: boolean; waiting: boolean; buyerIds: string[] } {
  const salesperson = input.actorRole === "SALESPERSON";
  const ownedBySomeoneElse = Boolean(input.listingAgentId && input.listingAgentId !== input.actorId);
  if (!salesperson || !ownedBySomeoneElse) return { canRequest: false, waiting: false, buyerIds: [] };
  const requested = new Set(input.requestedBuyerIds);
  const buyerIds = input.ownBuyerIds.filter((id) => !requested.has(id));
  return {
    canRequest: buyerIds.length > 0,
    waiting: input.ownBuyerIds.some((id) => requested.has(id)),
    buyerIds,
  };
}
