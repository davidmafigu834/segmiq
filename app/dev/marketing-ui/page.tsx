import { notFound } from "next/navigation";
import { MarketingUiStudio } from "./MarketingUiStudio";

export default function MarketingUiPage({ searchParams }: { searchParams?: { screen?: string } }) {
  if (process.env.NODE_ENV === "production") notFound();
  return <MarketingUiStudio initialScreen={searchParams?.screen} />;
}
