import { redirect } from "next/navigation";
import { MarketingUiStudio } from "../dev/marketing-ui/MarketingUiStudio";
import { getOperationalSession } from "@/lib/auth/operational-session";

export const dynamic = "force-dynamic";

const ALLOWED = new Set(["CLIENT_MANAGER", "SALESPERSON", "SUPER_ADMIN"]);

export default async function AgencyDeskPage({ searchParams }: { searchParams?: { screen?: string } }) {
  const session = await getOperationalSession();
  if (!session?.userId || !ALLOWED.has(session.role)) {
    redirect("/login?callbackUrl=/agency");
  }
  return <MarketingUiStudio initialScreen={searchParams?.screen} />;
}
