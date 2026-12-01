"use client";

import Link from "next/link";
import { CompanyRePageFrame } from "@/components/real-estate/company/CompanyRePageFrame";
import { ListingWorkList } from "@/components/real-estate/listings/ListingWorkList";
import { ManualPropertyButton } from "@/components/real-estate/properties/ManualPropertyButton";
import type { CompanyPageChrome } from "@/lib/real-estate/company-page-chrome";

export function CompanyListingsPage({
  chrome,
  clientId,
}: {
  chrome: CompanyPageChrome;
  clientId: string;
}) {
  return (
    <CompanyRePageFrame
      chrome={chrome}
      breadcrumb="Company / Properties"
      context="Stock"
      title="Properties"
      description="In preparation, on the market, and under offer."
      primaryAction={null}
      titleActions={
        <>
          <Link href="/client/listings/mandate" className="re-focus inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-sales-brand px-4 text-[14px] font-semibold text-sales-brand-text">
            + New seller form
          </Link>
          <ManualPropertyButton clientId={clientId} label="+ Add a property" />
        </>
      }
    >
      <ListingWorkList clientId={clientId} surface="client" />
    </CompanyRePageFrame>
  );
}
