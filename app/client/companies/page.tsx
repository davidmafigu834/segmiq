import ClientCustomersPage from "../customers/page";

export const dynamic = "force-dynamic";

export default function ClientCompaniesPage({
  searchParams,
}: {
  searchParams: { clientId?: string };
}) {
  return (
    <ClientCustomersPage
      searchParams={searchParams}
      presentation={{
        title: "Companies",
        breadcrumbPage: "COMPANIES",
        breadcrumb: "Company / Companies",
        description: "Organisations you sell to. People at those companies stay on Contacts.",
        tab: "companies",
      }}
    />
  );
}
