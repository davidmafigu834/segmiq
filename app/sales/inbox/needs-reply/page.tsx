import { SalesInboxPageView } from "../SalesInboxPageView";

export const dynamic = "force-dynamic";

export default function AwaitingReplyInboxPage() {
  return (
    <SalesInboxPageView
      breadcrumb="Sales / Inbox"
      pageTitle="Sales Inbox"
      initialFilter="awaiting_reply"
    />
  );
}
