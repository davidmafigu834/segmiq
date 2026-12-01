import { SalesInboxPageView } from "../SalesInboxPageView";

export const dynamic = "force-dynamic";

export default function FollowUpDueInboxPage() {
  return (
    <SalesInboxPageView
      breadcrumb="Sales / Inbox"
      pageTitle="Sales Inbox"
      initialFilter="follow_up_due"
    />
  );
}
