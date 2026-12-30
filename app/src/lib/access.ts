import type { Entry, Role } from "./types";

/**
 * Who can sign in, and which screens each role may open. What a role may *do* is in `refusal` (logic.ts).
 * This is a demonstration: a static site cannot keep anyone out. A real product checks both on its server.
 */
export interface Person {
  id: string;
  name: string;
  email: string;
  role: Role;
  title: string;
  /** What this person may do, and what they may not. */
  can: string;
  cannot: string;
}

export const PEOPLE: Person[] = [
  {
    id: "officer",
    name: "Anvita Solmarkar",
    email: "anvita.s@tejovan.example",
    role: "officer",
    title: "Evaluation officer",
    can: "Checks bids, writes to bidders, records quality marks and tests own tenders",
    cannot: "Cannot approve the report or open prices",
  },
  {
    id: "chair",
    name: "Devrath Kunthal",
    email: "devrath.k@tejovan.example",
    role: "chair",
    title: "Committee chair",
    can: "Approves the technical report, opens prices and decides on unusually low prices",
    cannot: "Cannot change the officer's checks or write to bidders about them",
  },
  {
    id: "auditor",
    name: "Leelanya Morvakar",
    email: "leelanya.m@tejovan.example",
    role: "auditor",
    title: "Auditor",
    can: "Reads every screen, record and log entry",
    cannot: "Cannot change anything",
  },
];

const EVERYONE: Role[] = ["officer", "chair", "auditor"];
/** The menu, in order. A screen missing from a person's menu also refuses to open by its address. */
export const SCREENS: { href: string; label: string; roles: Role[] }[] = [
  { href: "/", label: "Tenders", roles: EVERYONE },
  { href: "/setup/", label: "Criteria", roles: EVERYONE },
  { href: "/intake/", label: "Bids received", roles: ["officer", "auditor"] },
  { href: "/matrix/", label: "Evaluation", roles: EVERYONE },
  { href: "/clarifications/", label: "Clarifications", roles: ["officer", "auditor"] },
  { href: "/marks/", label: "Quality marks", roles: EVERYONE },
  { href: "/report/", label: "Report and prices", roles: EVERYONE },
  { href: "/records/", label: "Records and log", roles: EVERYONE },
];
const HIDDEN: typeof SCREENS = [
  { href: "/review/", label: "Evidence", roles: EVERYONE },
  { href: "/upload/", label: "Your own tender", roles: EVERYONE },
  { href: "/benefits/", label: "Time saved", roles: EVERYONE },
  { href: "/accuracy/", label: "AI accuracy", roles: EVERYONE },
  { href: "/about/", label: "How this was built", roles: EVERYONE },
];

export function mayOpen(role: Role, path: string): boolean {
  const found = [...SCREENS, ...HIDDEN].find((s) => s.href !== "/" && path.startsWith(s.href.slice(0, -1)));
  return !found || found.roles.includes(role);
}

export const personFor = (role: Role) => PEOPLE.find((p) => p.role === role)!;
/** Name and role, for records and the log. */
export const whoIs = (by: Entry["by"]) =>
  by === "system" ? "System" : `${personFor(by).name}, ${personFor(by).title}`;
