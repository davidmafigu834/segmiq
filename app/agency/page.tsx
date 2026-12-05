import { redirect } from "next/navigation";
import { getOperationalSession } from "@/lib/auth/operational-session";

export const dynamic = "force-dynamic";

export default async function AgencyDeskPage() {
  const session = await getOperationalSession();
  if (!session?.userId) redirect("/login?callbackUrl=/sales/dashboard");
  if (session.role === "SALESPERSON") redirect("/sales/dashboard");
  redirect("/client/dashboard");
}
