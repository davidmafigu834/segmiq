import { redirect } from "next/navigation";
import { getOperationalSession } from "@/lib/auth/operational-session";
import { canActAsSalesperson } from "@/lib/auth/sales-capabilities";
import { loadSalesShellProps } from "@/lib/sales/sales-shell-props";
import { readSalesWorkflowPreset } from "@/lib/sales/solar-workflow/service";
import type { SalesWorkflowPreset } from "@/lib/sales/solar-workflow/types";

export async function loadPresetSalesPage(presets: readonly SalesWorkflowPreset[]) {
  const session = await getOperationalSession();
  if (!session?.userId || !canActAsSalesperson(session)) redirect("/login");
  const preset = session.clientId ? await readSalesWorkflowPreset(session.clientId) : null;
  if (!session.clientId || !preset || !presets.includes(preset)) redirect("/sales/dashboard");
  const shell = await loadSalesShellProps(session);
  return { session, shell, clientId: session.clientId, preset };
}

export async function loadSolarSalesPage() {
  const loaded = await loadPresetSalesPage(["SOLAR_INSTALLATION"]);
  return { session: loaded.session, shell: loaded.shell, clientId: loaded.clientId };
}
