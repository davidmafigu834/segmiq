import { SalesInboxPageView } from "../SalesInboxPageView";

export const dynamic = "force-dynamic";

export default function SalesHotLeadsPage() {
  return (
    <SalesInboxPageView
      breadcrumb="Sales / Inbox"
      pageTitle="Sales Inbox"
      initialFilter="hot"
    />
  );
}
