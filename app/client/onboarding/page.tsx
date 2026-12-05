import ClientCustomersPage from "../customers/page";

export const dynamic = "force-dynamic";

export default function ClientOnboardingPage({
  searchParams,
}: {
  searchParams: { clientId?: string };
}) {
  return (
    <ClientCustomersPage
      searchParams={searchParams}
      presentation={{
        title: "Onboarding",
        breadcrumbPage: "ONBOARDING",
        breadcrumb: "Company / Onboarding",
        description: "Won deals that are ready to start as clients.",
        wonOnly: true,
      }}
    />
  );
}
