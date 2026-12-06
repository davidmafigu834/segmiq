"use client";

import { useState, type FormEvent } from "react";
import { MarketingSheet, SheetActions } from "@/components/sales/marketing/MarketingSheet";

const SOURCES = ["Website", "Facebook", "Instagram", "WhatsApp", "LinkedIn", "Referral", "Walk-in", "Phone", "Email", "Other"];
const PRIORITIES = [
  { id: "low", label: "Low", saved: "cold" },
  { id: "normal", label: "Normal", saved: "warm" },
  { id: "high", label: "High", saved: "hot" },
] as const;

export function MarketingCreateSheet({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [leadName, setLeadName] = useState("");
  const [company, setCompany] = useState("");
  const [industry, setIndustry] = useState("");
  const [contact, setContact] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [source, setSource] = useState(SOURCES[0]);
  const [priority, setPriority] = useState<(typeof PRIORITIES)[number]["id"]>("normal");
  const [budget, setBudget] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (phone.trim().replace(/\D/g, "").length < 6) {
      setError("Enter a phone number.");
      return;
    }
    if (!contact.trim() && !company.trim() && !leadName.trim()) {
      setError("Enter a company or a contact.");
      return;
    }
    setBusy(true);
    setError(null);
    const savedPriority = PRIORITIES.find((item) => item.id === priority)?.saved;
    const res = await fetch("/api/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "lead",
        name: contact.trim() || leadName.trim() || company.trim(),
        company: company.trim() || undefined,
        industry: industry.trim() || undefined,
        email: email.trim() || undefined,
        phone: phone.trim(),
        whatsapp: whatsapp.trim() || undefined,
        source,
        budget: budget.trim() || undefined,
        priority: savedPriority,
        projectType: leadName.trim() || undefined,
        notes: leadName.trim() && leadName.trim() !== contact.trim() ? leadName.trim() : undefined,
        initialStatus: "NEW",
        ...(source === "Walk-in" ? { intakeOutcome: "still_deciding" } : {}),
      }),
    });
    const json = (await res.json().catch(() => ({}))) as { error?: string };
    setBusy(false);
    if (!res.ok) {
      setError(json.error === "duplicate" ? "This phone is already on a lead." : json.error || "Could not add the lead.");
      return;
    }
    onSuccess();
  }

  return (
    <MarketingSheet title="New lead" kicker="Lead register" detail="Company and phone are enough to start. A follow-up comes after." onClose={onClose}>
      <form className="so-form" onSubmit={(event) => void save(event)}>
        <label className="so-label">Lead name<input className="so-field" value={leadName} onChange={(event) => setLeadName(event.target.value)} autoFocus /></label>
        <label className="so-label">
          Company
          <span className="so-hint">Stored on the lead with the contact.</span>
          <input className="so-field" value={company} onChange={(event) => setCompany(event.target.value)} />
        </label>
        <label className="so-label">Industry<input className="so-field" value={industry} onChange={(event) => setIndustry(event.target.value)} /></label>
        <label className="so-label">Contact<input className="so-field" value={contact} onChange={(event) => setContact(event.target.value)} /></label>
        <label className="so-label">Email<input className="so-field" type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
        <label className="so-label">Phone<input className="so-field" value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" /></label>
        <label className="so-label">
          WhatsApp number
          <span className="so-hint">Stored for the live hub. Nothing is sent from here.</span>
          <input className="so-field" value={whatsapp} onChange={(event) => setWhatsapp(event.target.value)} inputMode="tel" />
        </label>
        <label className="so-label">
          Source
          <select className="so-field" value={source} onChange={(event) => setSource(event.target.value)}>
            {SOURCES.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label className="so-label">
          Priority
          <select className="so-field" value={priority} onChange={(event) => setPriority(event.target.value as (typeof PRIORITIES)[number]["id"])}>
            {PRIORITIES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <label className="so-label">Budget max<input className="so-field" value={budget} onChange={(event) => setBudget(event.target.value)} inputMode="decimal" /></label>
        {error ? <p className="so-alert" role="alert">{error}</p> : null}
        <SheetActions submitLabel="Add lead" busy={busy} onClose={onClose} />
      </form>
    </MarketingSheet>
  );
}
