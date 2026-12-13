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
  // Owner decisions applied 2026-12-13 (see docs/policy-sources.md):
  // examination article is student-experience sample with no official
  // link; library figures stay sample (Islamabad rules not applied to
  // Sahiwal); transport fee follows the official Sahiwal page.
  "Examination Rules and Makeup Exams":
    "sample policy, confirmed from student experience, not an official document",
  "Library Hours and Rules":
    "sample policy, not an official Sahiwal rule",
  "Hostel and Transport":
    `Transport fee corroborated: Rs. 35,000 per semester, fee waivers and instalments not allowed — official COMSATS Sahiwal Transport page, accessed ${POLICY_SOURCE_ACCESS_DATE}: https://sahiwal.comsats.edu.pk/Website/comsats-transport; hostel fee and other CAMPUSOS details remain sample demonstration data`,
};

export function policySourceLabel(title: string, fallback: string): string {
  return POLICY_SOURCE_LABELS[title] || fallback;
}
