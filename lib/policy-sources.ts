// Sample-policy labelling for KB articles.
// Every rule in CAMPUSOS is a SAMPLE policy for the fictional
// CampusOS Demo University. Where a figure was informed by a public
// web page, the reference link is recorded ONLY in
// docs/policy-sources.md — never shown in the UI or assistant, and
// with no claim of affiliation with any real institution.
export const POLICY_SOURCE_LABELS: Record<string, string> = {
  "Attendance Policy and the 80% Rule":
    "sample policy: 80% attendance is mandatory to be eligible for examination; CAMPUSOS warning/at-risk workflow details are sample demonstration data",
  "Examination Rules and Makeup Exams":
    "sample policy, confirmed from student experience, not an official document",
  "Library Hours and Rules":
    "sample policy, not an official university rule",
  "Hostel and Transport":
    "sample policy: transport fee Rs. 35,000 per semester, fee waivers and instalments not allowed; hostel fee and other CAMPUSOS details are sample demonstration data",
};

export function policySourceLabel(title: string, fallback: string): string {
  return POLICY_SOURCE_LABELS[title] || fallback;
}
