"use client";

import { useCompanyWorkspace } from "@/components/company/CompanyWorkspaceContext";
import { CompanyDashboardHeader } from "../CompanyDashboardHeader";
import type { UserRole } from "@/types";

export function CompanySettingsHeader({
  unreadNotifications,
  notificationRole,
  userName,
  avatarUrl,
}: {
  unreadNotifications: number;
  notificationRole: UserRole;
  userName: string;
  avatarUrl?: string | null;
}) {
  const { isRealEstate } = useCompanyWorkspace();
  return (
    <CompanyDashboardHeader
      unreadNotifications={unreadNotifications}
      notificationRole={notificationRole}
      userName={userName}
      avatarUrl={avatarUrl}
      canAddLead={false}
      breadcrumb="Company / Settings"
      title="Settings"
      description={isRealEstate ? "The agency profile, and how the desk is configured." : "Manage your company account, preferences and system configuration."}
      primaryAction={null}
    />
  );
}
