import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  absolutePosterImage,
  privateStatusPhotoKeys,
  publicStatusPhotoUrls,
  statusPosterCopy,
  statusPosterTemplate,
  usesLandlordsJunctionPoster,
} from "../lib/real-estate/funnels/status-poster";

const origin = "https://app.segmiq.com";
const clientId = "11111111-1111-4111-8111-111111111111";
const listingId = "22222222-2222-4222-8222-222222222222";

describe("status poster copy", () => {
  it("uses the share headline and short description ahead of the address", () => {
    const copy = statusPosterCopy({
      shareTitle: "Charter House | Landmark CBD investment",
      shareSummary: "A ten-storey office tower on a two-storey podium in the Bulawayo CBD.",
      address: "12 Main Street",
      suburb: "CBD",
      description: "Longer listing description that should stay off the poster.",
      bedrooms: 0,
      priceLabel: "US$1,200,000",
      transactionType: "sale",
    });
    assert.equal(copy.headline, "Charter House | Landmark CBD investment");
    assert.equal(copy.summary, "A ten-storey office tower on a two-storey podium in the Bulawayo CBD.");
    assert.equal(copy.price, "US$1,200,000");
    assert.equal(copy.kicker, "For sale");
    assert.equal(copy.facts, "CBD");
  });

  it("falls back to the listing description, then a factual line from the property", () => {
    const fromDescription = statusPosterCopy({
      address: "2 Baines Avenue",
      suburb: "Avondale",
      description: "Family home with a garden and a separate cottage.",
      bedrooms: 4,
      bathrooms: 2,
    });
    assert.equal(fromDescription.headline, "2 Baines Avenue");
    assert.equal(fromDescription.summary, "Family home with a garden and a separate cottage.");
    assert.equal(fromDescription.facts, "Avondale  ·  4 bed  ·  2 bath");

    const composed = statusPosterCopy({
      suburb: "Burnside",
      bedrooms: 3,
      category: "house",
      transactionType: "rental",
      price: 800,
    });
    assert.equal(composed.headline, "Burnside");
    assert.equal(composed.summary, "A 3 bedroom house in Burnside.");
    assert.equal(composed.kicker, "To let");
    assert.equal(composed.price, "US$800");
    assert.equal(composed.facts, "3 bed");
  });

  it("uses the branded poster only for Landlords Junction", () => {
    assert.equal(usesLandlordsJunctionPoster("Landlords Junction Properties"), true);
    assert.equal(usesLandlordsJunctionPoster("landlords   junction"), true);
    assert.equal(usesLandlordsJunctionPoster("Charter Estates"), false);
    assert.equal(usesLandlordsJunctionPoster(null), false);
  });

  it("keeps an unknown template on Night desk", () => {
    assert.equal(statusPosterTemplate("bill"), "bill");
    assert.equal(statusPosterTemplate("estate"), "estate");
    assert.equal(statusPosterTemplate("logo"), "night");
    assert.equal(statusPosterTemplate(null), "night");
  });
});

describe("status poster photographs", () => {
  it("keeps the share image, public listing photos and page photos, and skips logos", () => {
    const html = `
      <img class="brand-logo" src="/listings/charter-house/landlords-junction-logo.webp" alt="Landlords Junction" />
      <img src="/listings/charter-house/charter-house-street.jpg" alt="Street" />
      <img src="/listings/charter-house/charter-house-tower.jpg" alt="Tower" />
      <img src="https://cdn.example.com/front.jpg" alt="Front" />
    `;
    const urls = publicStatusPhotoUrls({
      origin,
      shareImageUrl: "/listings/charter-house/charter-house-street.jpg",
      listingPhotos: [
        "https://cdn.example.com/lounge.jpg",
        `clients/${clientId}/listings/${listingId}/photos/room.jpg`,
      ],
      html,
    });
    assert.deepEqual(urls, [
      `${origin}/listings/charter-house/charter-house-street.jpg`,
      "https://cdn.example.com/lounge.jpg",
      `${origin}/listings/charter-house/charter-house-tower.jpg`,
    ]);
    assert.equal(absolutePosterImage("javascript:alert(1)", origin), null);
    assert.deepEqual(
      privateStatusPhotoKeys(
        [`clients/${clientId}/listings/${listingId}/photos/room.jpg`, "https://cdn.example.com/lounge.jpg"],
        clientId,
        listingId
      ),
      [`clients/${clientId}/listings/${listingId}/photos/room.jpg`]
    );
  });
});
