// Official-source labelling for KB articles (checked 2026-12-13).
// Only pages actually opened on official COMSATS domains are cited.
// A corroborated service/core rule does NOT turn the whole CAMPUSOS
// article into an official policy: CAMPUSOS procedures, approval chains,
// timelines and demonstration figures remain sample data unless stated.
export const POLICY_SOURCE_ACCESS_DATE = "2026-12-13";

const STUDENT_AFFAIRS =
  "http://islamabad.comsats.edu.pk/Website/student-affairs";
const ATTENDANCE_SOURCE =
  "http://ww2.comsats.edu.pk/ms_swl/ExaminationsGradingBSAF.aspx";

const serviceCorroborated = (service: string) =>
  `Related service corroborated (${service}) on the official CUI Islamabad Student Affairs page, accessed ${POLICY_SOURCE_ACCESS_DATE}: ${STUDENT_AFFAIRS}; CAMPUSOS procedure, approval chain and timelines remain sample demonstration data`;

export const POLICY_SOURCE_LABELS: Record<string, string> = {
  "Attendance Policy and the 80% Rule":
    `Core rule corroborated: 80% attendance is mandatory to be eligible for examination — official COMSATS Sahiwal Examinations and Grading page, accessed ${POLICY_SOURCE_ACCESS_DATE}: ${ATTENDANCE_SOURCE}; CAMPUSOS warning/at-risk workflow details remain sample demonstration data`,
  "Character Certificate Procedure": serviceCorroborated(
    "collection of character-certificate applications",
  ),
  "Clearance Certificate Procedure": serviceCorroborated(
    "collection of clearance forms and clearance-status checks",
  ),
  "Fee Deadline, Installments and Concession": serviceCorroborated(
    "fee-installment and fee-concession queries",
  ),
  "Bonafide Certificate and Transcript Request": serviceCorroborated(
    "bona fide certificate applications and transcript services",
  ),
  // The following remain sample because the official pages opened either
  // did not state the CAMPUSOS rule or stated a different campus/programme
  // rule. See docs/policy-sources.md for the differences; app rules were
  // deliberately not changed without the owner's decision.
  "Examination Rules and Makeup Exams":
    "CAMPUSOS sample policies (demonstration data); official grading weights found differ — see docs/policy-sources.md",
  "Library Hours and Rules":
    "CAMPUSOS sample policies (demonstration data); no Sahiwal hours/borrowing rule was found on the official Sahiwal library page opened, and the official Junaid Zaidi Library rules found are for Islamabad and differ — see docs/policy-sources.md",
  "Hostel and Transport":
    "CAMPUSOS sample policies (demonstration data); official Sahiwal transport fee found differs — see docs/policy-sources.md",
};

export function policySourceLabel(title: string, fallback: string): string {
  return POLICY_SOURCE_LABELS[title] || fallback;
}
