/** Who may see a seller, and who a property belongs to after one is linked. */

export function sellerPhoneDigits(phone: string): string {
  return phone.replace(/\D/g, "");
}

export function ownSellerContactId(
  contacts: readonly { id: string; ownerId: string | null; phone: string | null }[],
  actorId: string,
  phone: string,
): string | null {
  const needle = sellerPhoneDigits(phone).slice(-8);
  if (needle.length < 8) return null;
  const match = contacts.find((row) => row.ownerId === actorId && sellerPhoneDigits(row.phone ?? "").endsWith(needle));
  return match?.id ?? null;
}

export function propertySellerView(input: {
  actorId: string;
  actorRole: string;
  sellerOwnerId: string | null;
  sellerName: string | null;
  opportunityId: string | null;
  opportunityOwnerId: string | null;
}): { seller: { name: string; opportunityId: string } | null; canAddSeller: boolean } {
  const manager = input.actorRole === "CLIENT_MANAGER" || input.actorRole === "SUPER_ADMIN";
  const owns = input.sellerOwnerId != null && input.sellerOwnerId === input.actorId;
  const name = input.sellerName?.trim() || null;
  const visible = Boolean(name && input.opportunityId && (owns || manager));
  const open = input.opportunityOwnerId == null || input.opportunityOwnerId === input.actorId;
  return {
    seller: visible && input.opportunityId && name ? { name, opportunityId: input.opportunityId } : null,
    canAddSeller: input.sellerOwnerId == null && open,
  };
}

/** Linking a seller gives the listing to that agent. */
export function listingAgentAfterSellerLink(actorId: string): string {
  return actorId;
}
