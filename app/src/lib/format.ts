import type { Outcome, Role, Status } from "./types";

export function rupees(n: number): string {
  return "₹" + new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(n);
}

/** Large amounts in lakh (1,00,000) and crore (1,00,00,000), as they are said in India. */
export function shortRupees(n: number): string {
  const size = Math.abs(n);
  const sign = n < 0 && size >= 0.5 ? "−" : "";
  const [unit, name] = size >= 9_999_500 ? [1e7, " crore"] : size >= 1e5 ? [1e5, " lakh"] : [1, ""];
  const digits = unit === 1 ? 0 : 2;
  return `${sign}₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: digits }).format(size / unit)}${name}`;
}

export function count(n: number): string {
  return new Intl.NumberFormat("en-IN").format(n);
}

export function day(iso: string): string {
  return new Date(iso.length === 10 ? iso + "T00:00:00Z" : iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function moment(iso: string): string {
  return `${day(iso)}, ${iso.slice(11, 16)}`;
}

export const STATUS_LABEL: Record<Status, string> = {
  PASS: "Meets",
  FAIL: "Does not meet",
  MISSING: "Missing",
  NEEDS_REVIEW: "Needs review",
};

export const OUTCOME_LABEL: Record<Outcome, string> = { MEETS: "Meets", NOT_MET: "Does not meet" };

export const ROLE_LABEL: Record<Role, string> = {
  officer: "Evaluation officer",
  chair: "Committee chair",
  auditor: "Auditor",
};

export const DOCUMENT_LABEL: Record<string, string> = {
  cover_letter: "Cover letter",
  financial_statement: "Audited accounts",
  ca_certificate: "CA certificate",
  purchase_order: "Purchase order",
  completion_certificate: "Completion certificate",
  iso_certificate: "ISO 9001 certificate",
  emd_guarantee: "EMD bank guarantee",
  fee_receipt: "Tender fee receipt",
  technical_proposal: "Technical proposal",
  udyam_certificate: "Udyam (MSE) certificate",
  bid_securing_declaration: "Bid-securing declaration",
  integrity_pact: "Integrity Pact",
  non_debarment_declaration: "Declaration of not being debarred",
  local_content_certificate: "Local content certificate",
  manufacturer_authorisation: "Manufacturer's authorisation",
  other: "Other",
};

const FIELD_LABEL: Record<string, string> = {
  turnover: "Turnover",
  net_worth: "Net worth",
  quantity: "Quantity",
  product: "Product",
  completion_date: "Completed on",
  valid_until: "Valid until",
  standard: "Standard",
  emd_amount: "Amount in figures",
  emd_words: "Amount in words",
  fee_amount: "Fee paid",
  paid_on: "Paid on",
  category: "Enterprise category",
  activity: "Major activity",
  bidding_as: "Bidding as",
  signature: "Signature",
};

export function fieldLabel(field: string, period: string | null): string {
  const name = FIELD_LABEL[field] ?? field.replaceAll("_", " ");
  return period ? `${name}, FY ${period}` : name;
}

export function csv(rows: (string | number)[][]): string {
  // A leading = + - or @ would run as a formula in a spreadsheet, so it is prefixed.
  const cell = (v: string | number) => {
    const text = typeof v === "string" && /^[=+\-@]/.test(v) ? "'" + v : String(v);
    return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
}

export function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
