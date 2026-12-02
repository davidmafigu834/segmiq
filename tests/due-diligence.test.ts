import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { compareIds, compareNames, isZimbabweNationalId } from "../lib/real-estate/due-diligence/compare";
import { evaluateDueDiligence } from "../lib/real-estate/due-diligence/evaluate";
import { dueDiligenceEnabled } from "../lib/real-estate/due-diligence/flag";
import { verifyIdentity, smileSignature } from "../lib/real-estate/due-diligence/identity";
import { decideStatus, scoreRisk } from "../lib/real-estate/due-diligence/scoring";
import { interpretBiometricResult, toE164, verifySellerIdentity } from "../lib/identity-verification";
import type { DocumentExtraction, DocumentInput, EvaluationInput } from "../lib/real-estate/due-diligence/types";

function extraction(
  overrides: Partial<Omit<DocumentExtraction, "fields">> & { fields?: Partial<DocumentExtraction["fields"]> } = {}
): DocumentExtraction {
  const fields: DocumentExtraction["fields"] = {
    fullName: "Tendai Moyo",
    otherNames: [],
    idNumber: "12345678A12",
    dateOfBirth: null,
    propertyDescription: null,
    standNumber: null,
    suburb: null,
    city: null,
    deedNumber: null,
    localAuthority: null,
    issueDate: null,
    expiryDate: null,
    developerName: null,
    permitNumber: null,
    agreementNumber: null,
    restrictions: [],
    ...overrides.fields,
  };
  return {
    documentType: "national_id",
    confidence: 0.9,
    quality: "readable",
    qualityNotes: "",
    redFlags: [],
    ...overrides,
    fields,
  };
}

function document(id: string, declaredType: DocumentInput["declaredType"], extracted: DocumentExtraction | null, fileName = `${declaredType}.pdf`): DocumentInput {
  return { id, declaredType, fileName, extracted };
}

function input(partial: Partial<EvaluationInput> = {}): EvaluationInput {
  return {
    seller: {
      fullName: "Tendai Moyo",
      idNumber: "12345678A12",
      phone: "+263771234567",
  const seller: EvaluationInput["seller"] = {
    fullName: "Tendai Moyo",
    idNumber: "12345678A12",
    phone: "+263771234567",
    email: "tendai@example.com",
    maritalStatus: "single",
    sellerKind: "individual",
    companyName: "",
    actingCapacity: "owner",
    representativeName: "",
    ...partial.seller,
  };
  const property: EvaluationInput["property"] = {
    address: "12 Baines Avenue",
    standNumber: "1234",
    suburb: "Borrowdale",
    city: "Harare",
    propertyType: "residential",
    tenureType: "title_deed",
    askingPriceUsd: 80000,
    localAuthority: "City of Harare",
    ...partial.property,
  };
  return {
    seller,
    property,
    documents: partial.documents ?? [],
    identity: partial.identity === undefined ? {
      provider: "smile_id",
      status: "verified",
      detail: "Validated",
      reference: "job-1",
      returnedName: "Tendai Moyo",
    } : partial.identity,
    document("id", "national_id", extraction()),
    document("deed", "title_deed", extraction({
      documentType: "title_deed",
      fields: { fullName: "Moyo Tendai", standNumber: "Stand 1234", suburb: "Borrowdale", idNumber: "12-345678A12", deedNumber: "1234/2020" },
    })),
    document("rates", "rates_clearance", extraction({ documentType: "rates_clearance", fields: { fullName: "Tendai Moyo" } })),
    document("diagram", "survey_diagram", extraction({ documentType: "survey_diagram", fields: { fullName: null, idNumber: null } })),
  ];
}

    document("rates", "rates_clearance", extraction({ documentType: "rates_clearance", fields: { fullName: "Tendai Moyo", expiryDate: "2099-01-01" } })),
  it("stays a conditional pass on a complete title deed until the Deeds Registry search is recorded", () => {
    const result = evaluateDueDiligence(input({ documents: titleFile() }));
    assert.equal(result.status, "conditional_pass");
    assert.equal(result.checks.find((item) => item.code === "deeds_registry_search")?.status, "warning");
    assert.equal(result.checks.find((item) => item.code === "identity_name_match")?.status, "pass");
    assert.ok(result.recommendations.some((item) => item.includes("Deeds Registry")));
    assert.ok(result.recommendations.some((item) => item.includes("SI 76 of 2025")));
    assert.equal(result.missingDocuments.length, 0);
    assert.ok(result.score >= 50 && result.score < 80);
  });

  it("fails a title deed with no rates clearance", () => {
    const documents = titleFile().filter((item) => item.declaredType !== "rates_clearance");
    const result = evaluateDueDiligence(input({ documents }));
    assert.equal(result.status, "fail");
    assert.ok(result.missingDocuments.includes("Rates clearance"));
    assert.equal(result.checks.find((item) => item.code === "document_rates_clearance")?.critical, true);
  });

  it("fails when the deed name does not match the seller", () => {
    const documents = titleFile().map((item) => item.declaredType === "title_deed"
      ? document(item.id, item.declaredType, extraction({ documentType: "title_deed", fields: { fullName: "Rudo Ncube", standNumber: "1234", suburb: "Borrowdale" } }))
      : item);
    const result = evaluateDueDiligence(input({ documents }));
    assert.equal(result.status, "fail");
    assert.equal(result.checks.find((item) => item.code === "identity_name_match")?.status, "fail");
  });

  it("fails a council cession without an agreement of sale", () => {
    const result = evaluateDueDiligence(input({
      property: { tenureType: "council_cession" },
      documents: [document("id", "national_id", extraction())],
    }));
    assert.equal(result.status, "fail");
    assert.ok(result.missingDocuments.includes("Agreement of sale"));
    assert.equal(result.checks.find((item) => item.code === "council_verification")?.status, "warning");
  });

  it("fails a developer cession that is missing a permit", () => {
    const result = evaluateDueDiligence(input({
      property: { tenureType: "developer_cession" },
      documents: [
        document("id", "national_id", extraction()),
        document("sub", "subdivision_permit", extraction({ documentType: "subdivision_permit", fields: { standNumber: "1234", fullName: "Tendai Moyo" } })),
        document("dev", "development_permit", extraction({ documentType: "development_permit", fields: { standNumber: "1234", fullName: "Tendai Moyo" } })),
      ],
    }));
    assert.equal(result.status, "fail");
    assert.ok(result.missingDocuments.includes("Certificate of compliance"));
      ],
    }));
    assert.equal(result.status, "fail");
    assert.ok(result.missingDocuments.includes("Development permit"));
    assert.equal(result.checklist.find((item) => item.code === "document_development_permit")?.status, "missing");
  });

  it("can pass a developer file when identity is verified and every required document matches", () => {
    const result = evaluateDueDiligence(input({
      property: { tenureType: "developer_cession", askingPriceUsd: 40000 },
      documents: [
        document("id", "national_id", extraction()),
        document("sub", "subdivision_permit", extraction({ documentType: "subdivision_permit", fields: { standNumber: "1234", suburb: "Borrowdale", fullName: "Tendai Moyo" } })),
        document("dev", "development_permit", extraction({ documentType: "development_permit", fields: { standNumber: "1234", suburb: "Borrowdale", fullName: "Tendai Moyo" } })),
        document("rates", "rates_clearance", extraction({ documentType: "rates_clearance", fields: { fullName: "Tendai Moyo", expiryDate: "2099-01-01" } })),
      ],
    }));
    assert.equal(result.status, "pass");
    assert.ok(result.score >= 80);
  });

  it("fails an expired rates clearance", () => {
    const documents = titleFile().map((item) => item.declaredType === "rates_clearance"
      ? document(item.id, item.declaredType, extraction({ documentType: "rates_clearance", fields: { fullName: "Tendai Moyo", expiryDate: "2020-01-01" } }))
      : item);
    const result = evaluateDueDiligence(input({ documents }));
    assert.equal(result.status, "fail");
    assert.equal(result.checks.find((item) => item.code === "rates_expiry")?.status, "fail");
    assert.ok(result.redFlags.some((item) => item.includes("expired")));
    assert.ok(result.recommendations.some((item) => item.includes("current rates clearance")));
  });

  it("treats a printed bond as a red flag and a conditional pass", () => {
    const result = evaluateDueDiligence(input({
      property: { tenureType: "developer_cession", askingPriceUsd: 40000 },
      documents: [
        document("id", "national_id", extraction()),
        document("sub", "subdivision_permit", extraction({ documentType: "subdivision_permit", fields: { standNumber: "1234", suburb: "Borrowdale", fullName: "Tendai Moyo" } })),
        document("dev", "development_permit", extraction({
          documentType: "development_permit",
          fields: { standNumber: "1234", suburb: "Borrowdale", fullName: "Tendai Moyo", restrictions: ["Mortgage bond in favour of CBZ"] },
        })),
        document("rates", "rates_clearance", extraction({ documentType: "rates_clearance", fields: { fullName: "Tendai Moyo", expiryDate: "2099-01-01" } })),
      ],
    }));
    assert.equal(result.status, "conditional_pass");
    assert.ok(result.score >= 50 && result.score < 80);
    assert.ok(result.redFlags.some((item) => item.includes("Mortgage bond in favour of CBZ")));
      documents: titleFile(),
    }));
    assert.ok(result.recommendations.some((item) => item.includes("conveyancer")));
  });

  it("does not treat a missing Smile ID configuration as a verified identity", async () => {
    let called = false;
    const outcome = await verifyIdentity(
      { idNumber: "12345678A12", fullName: "Tendai Moyo", jobId: "m1", userId: "u1" },
      { env: {}, fetchImpl: async () => { called = true; return new Response("{}"); } }
  it("does not treat an unknown Smile ID result as verified", async () => {
    const outcome = await verifyIdentity(
      { idNumber: "12345678A12", fullName: "Tendai Moyo", jobId: "m1", userId: "u1" },
      {
        env: { SMILE_ID_PARTNER_ID: "085", SMILE_ID_API_KEY: "secret", SMILE_ID_BASE_URL: "https://example.test" },
        fetchImpl: async () => Response.json({ ResultCode: "9999", ResultText: "Unrecognised", SmileJobID: "job-x" }),
      }
    );
    assert.equal(outcome.status, "inconclusive");
    assert.equal(outcome.provider, "smile_id");
  });

  it("does not treat a missing Smile ID configuration as a verified identity", async () => {
    assert.equal(outcome.status, "not_configured");
    assert.equal(called, false);
    const result = evaluateDueDiligence(input({ documents: titleFile(), identity: outcome }));
    assert.equal(result.checks.find((item) => item.code === "identity_verification")?.status, "warning");
    assert.notEqual(result.status, "pass");
  });
});

describe("due diligence comparison helpers", () => {
  it("matches names regardless of order and titles", () => {
    assert.equal(compareNames("Mr Tendai Moyo", "Moyo Tendai"), "match");
    assert.equal(compareNames("Tendai Moyo", "Rudo Ncube"), "mismatch");
    assert.equal(compareIds("12-345678 A12", "12345678A12"), "match");
    assert.equal(isZimbabweNationalId("12345678A12"), true);
    assert.equal(isZimbabweNationalId("ABC"), false);
  });

  it("signs Smile ID requests without treating an unknown result as verified", () => {
    const first = smileSignature("2026-11-10T00:00:00.000Z", "085", "secret");
    const second = smileSignature("2026-11-10T00:00:01.000Z", "085", "secret");
    assert.notEqual(first, second);
    assert.match(first, /^[A-Za-z0-9+/]+=*$/);
    const scored = scoreRisk([{ code: "x", label: "X", status: "fail", critical: true, weight: 25, detail: "Missing", evidence: {} }]);
    assert.equal(decideStatus([{ code: "x", label: "X", status: "fail", critical: true, weight: 25, detail: "Missing", evidence: {} }], scored.score), "fail");
  });

  it("stays off unless the deployment flag is on", () => {
    const failed = scoreRisk([{ code: "x", label: "X", status: "fail", critical: true, weight: 55, detail: "Missing", evidence: {} }]);
    assert.equal(decideStatus([{ code: "x", label: "X", status: "fail", critical: true, weight: 55, detail: "Missing", evidence: {} }], failed.score), "fail");
    const open = scoreRisk([{ code: "y", label: "Y", status: "warning", critical: false, weight: 25, detail: "Open", evidence: {} }]);
    assert.equal(decideStatus([{ code: "y", label: "Y", status: "warning", critical: false, weight: 25, detail: "Open", evidence: {} }], open.score), "conditional_pass");
    assert.equal(dueDiligenceEnabled({ RE_DUE_DILIGENCE: "false" }), false);
  });
});
