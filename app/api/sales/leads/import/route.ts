import { NextResponse } from "next/server";
import { requireSalesActorFromRequest } from "@/lib/api-guards";
import { createLead } from "@/lib/leads/createLead";

export const dynamic = "force-dynamic";

function parseCsv(text: string) {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return [];
  const headers = split(lines[0]).map((item) => item.trim().toLowerCase());
  return lines.slice(1, 101).map((line) => {
    const cells = split(line);
    const row: Record<string, string> = {};
    headers.forEach((header, index) => {
      row[header] = cells[index]?.trim() ?? "";
    });
    return row;
  });
}

function split(line: string) {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      cells.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  cells.push(current);
  return cells;
}

export async function POST(req: Request) {
  const guard = await requireSalesActorFromRequest(req);
  if (guard.error) return guard.error;
  if (!guard.session.clientId) return NextResponse.json({ error: "No company" }, { status: 400 });
  const text = await req.text();
  const rows = parseCsv(text).filter((row) => row.name || row.phone || row.email);
  let created = 0;
  const errors: string[] = [];
  for (const row of rows) {
    const result = await createLead({
      clientId: guard.session.clientId,
      source: "MANUAL",
      skipNotifications: true,
      overrideAssigneeId: guard.session.userId,
      formData: {
        name: row.name,
        company: row.company,
        phone: row.phone,
        email: row.email,
        budget: row.budget,
      },
    });
    if (result.ok) created += 1;
    else errors.push(result.error || row.name || "Row failed");
  }
  return NextResponse.json({ created, skipped: rows.length - created, errors: errors.slice(0, 5) });
}
