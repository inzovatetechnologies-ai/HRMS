import zlib from "zlib";
import * as XLSX from "xlsx";

export const OFFER_LETTER_ALLOWED_ROLES = ["SUPER_ADMIN", "ADMIN", "HR_MANAGER"];

export type OfferType = "FULL_TIME" | "INTERNSHIP" | "EXECUTIVE" | "COLLEGE_RECRUITING";

export interface CollegeCandidateRow {
  rowNumber: number;
  candidateName: string;
  email: string;
  college: string;
  domain: string;
  joiningDate?: string;
}

export function canAccessOfferLetters(role?: string | null): boolean {
  if (!role) return false;
  return OFFER_LETTER_ALLOWED_ROLES.includes(role.toUpperCase());
}

export interface OfferAnalysis {
  candidateName: string;
  email: string;
  role: string;
  department: string;
  joiningDate: string;
  compensation: string;
  offerType: OfferType;
  highlights: string[];
  rawTextPreview: string;
}

export interface ResumeAnalysis {
  candidateName: string;
  email: string;
  allEmails: string[];
  phone: string;
  rawTextPreview: string;
}

function decodePdfString(raw: string): string {
  return raw
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\r")
    .replace(/\\t/g, "\t")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")")
    .replace(/\\\\/g, "\\")
    .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
}

function decodeHexString(hex: string): string {
  const clean = hex.replace(/\s+/g, "");
  let out = "";
  // Check for UTF-16BE BOM (FEFF)
  if (clean.toUpperCase().startsWith("FEFF") && clean.length >= 8) {
    for (let i = 4; i + 3 < clean.length; i += 4) {
      const code = parseInt(clean.slice(i, i + 4), 16);
      if (code >= 32 || code === 10 || code === 13) out += String.fromCharCode(code);
    }
    return out;
  }
  for (let i = 0; i + 1 < clean.length; i += 2) {
    const code = parseInt(clean.slice(i, i + 2), 16);
    if (code >= 32 && code <= 126) out += String.fromCharCode(code);
  }
  return out;
}

function extractTextFromPdfStream(content: string): string {
  const chunks: string[] = [];
  // Match BT ... ET text blocks
  const btBlocks = content.match(/BT[\s\S]*?ET/g) || [content];

  for (const block of btBlocks) {
    const lineParts: string[] = [];
    // Match (...) Tj, [...] TJ, <hex> Tj
    const tokenRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*T[jJ']|\[([^\]]+)\]\s*TJ|<([0-9a-fA-F\s]+)>\s*Tj/g;
    let match: RegExpExecArray | null;
    while ((match = tokenRegex.exec(block)) !== null) {
      if (match[1] !== undefined) {
        lineParts.push(decodePdfString(match[1]));
      } else if (match[2] !== undefined) {
        // Array of strings and kerning numbers inside [...] TJ
        const inner = match[2];
        const innerRx = /\(([^()\\]*(?:\\.[^()\\]*)*)\)|<([0-9a-fA-F\s]+)>/g;
        let innerMatch: RegExpExecArray | null;
        let combined = "";
        while ((innerMatch = innerRx.exec(inner)) !== null) {
          if (innerMatch[1] !== undefined) combined += decodePdfString(innerMatch[1]);
          else if (innerMatch[2] !== undefined) combined += decodeHexString(innerMatch[2]);
        }
        if (combined) lineParts.push(combined);
      } else if (match[3] !== undefined) {
        lineParts.push(decodeHexString(match[3]));
      }
    }
    if (lineParts.length > 0) {
      chunks.push(lineParts.join(" "));
    }
  }

  return chunks.join("\n");
}

/**
 * Pure Node.js, zero-dependency PDF & TXT text extractor (100% Vercel serverless compatible).
 */
export async function extractTextFromBuffer(buffer: Buffer, fileName: string): Promise<string> {
  const lower = (fileName || "").toLowerCase();
  if (lower.endsWith(".txt")) {
    return buffer.toString("utf8");
  }

  const rawLatin = buffer.toString("latin1");
  const extractedSegments: string[] = [];

  // 1. Decompress FlateDecode streams
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  while ((match = streamRegex.exec(rawLatin)) !== null) {
    const streamBytes = Buffer.from(match[1], "latin1");
    let decoded = "";
    try {
      decoded = zlib.inflateSync(streamBytes).toString("latin1");
    } catch {
      try {
        decoded = zlib.inflateRawSync(streamBytes).toString("latin1");
      } catch {
        // Uncompressed or non-flate stream
        decoded = match[1];
      }
    }
    const text = extractTextFromPdfStream(decoded);
    if (text.trim()) {
      extractedSegments.push(text);
    }
  }

  // 2. Fallback: extract any uncompressed BT..ET blocks directly
  if (extractedSegments.length === 0) {
    const directText = extractTextFromPdfStream(rawLatin);
    if (directText.trim()) {
      extractedSegments.push(directText);
    }
  }

  return extractedSegments.join("\n").replace(/\r\n/g, "\n").trim();
}

function cleanField(val?: string | null): string {
  if (!val) return "";
  return val
    .replace(/^[\s:–—-]+/, "")
    .replace(/[\s,.;]+$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractEmails(text: string): string[] {
  const matches = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  const unique = Array.from(new Set(matches.map((e) => e.toLowerCase())));
  // Prioritize personal/candidate emails over company domain emails
  return unique.filter((e) => !e.endsWith("@inzovate-technologies.com"));
}

/**
 * Analyze an Offer Letter PDF's text to extract candidate details and offer terms.
 */
export function analyzeOfferLetterText(text: string): OfferAnalysis {
  const normalized = text.replace(/\r\n/g, "\n").replace(/\u00a0/g, " ");
  const lines = normalized
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/^--\s*\d+\s+of\s+\d+\s*--$/i.test(l));

  // 1. Email
  const candidateEmails = extractEmails(normalized);
  const email = candidateEmails[0] || "";

  // 2. Candidate Name
  let candidateName = "";
  const namePatterns = [
    /(?:Dear|Hello|Hi)\s+(?:Mr\.?|Ms\.?|Mrs\.?|Dr\.?)?\s*([A-Z][a-zA-Z.\s]{1,45}?)(?:,|\n|$)/m,
    /(?:Candidate\s*Name|Name\s*of\s*(?:the\s*)?Candidate|Employee\s*Name|Intern\s*Name|To)\s*[:\-–]\s*([A-Z][a-zA-Z.\s]{1,45})/i,
    /Offer\s*Letter\s*(?:for|to)\s+([A-Z][a-zA-Z.\s]{1,45})/i,
  ];
  for (const rx of namePatterns) {
    const m = normalized.match(rx);
    if (m && m[1]) {
      const cleaned = cleanField(m[1]);
      if (cleaned.length >= 2 && !/inzovate|technologies|offer|letter|date/i.test(cleaned)) {
        candidateName = cleaned;
        break;
      }
    }
  }

  // 3. Role / Designation
  let role = "";
  const rolePatterns = [
    /(?:Position|Designation|Job\s*Title|Role|Offered\s*Role)\s*[:\-–]\s*([^\n,;.]{2,65})/i,
    /(?:position\s+of|role\s+of|designated\s+as|appointed\s+as|selected\s+as)\s+(?:a|an)?\s*([A-Z][a-zA-Z0-9\s\/&\-]{2,55}?)(?:\s+(?:at|in|with|effective|from|starting)|[.,\n]|$)/i,
    /([A-Z][a-zA-Z\s\/&-]{2,45}\s+(?:Intern|Engineer|Developer|Designer|Analyst|Manager|Executive|Lead|Architect))/,
  ];
  for (const rx of rolePatterns) {
    const m = normalized.match(rx);
    if (m && m[1]) {
      const cleaned = cleanField(m[1]);
      if (cleaned.length >= 3 && cleaned.length <= 65) {
        role = cleaned;
        break;
      }
    }
  }

  // 4. Department
  let department = "";
  const deptMatch = normalized.match(/(?:Department|Division|Team)\s*[:\-–]\s*([^\n,;.]{2,50})/i);
  if (deptMatch && deptMatch[1]) {
    department = cleanField(deptMatch[1]);
  }

  // 5. Joining Date
  let joiningDate = "";
  const datePatterns = [
    /(?:Date\s*of\s*Joining|Joining\s*Date|Start\s*Date|Commencement\s*Date|Effective\s*(?:Date|From))\s*[:\-–]?\s*([A-Za-z0-9,\s\-\/]{4,30})/i,
    /(?:join\s+(?:us\s+)?on|commencing\s+(?:from|on)|starting\s+(?:from|on))\s+([A-Za-z0-9,\s\-\/]{4,28})/i,
  ];
  for (const rx of datePatterns) {
    const m = normalized.match(rx);
    if (m && m[1]) {
      const cleaned = cleanField(m[1].split("\n")[0]);
      if (cleaned.length >= 4 && cleaned.length <= 30) {
        joiningDate = cleaned;
        break;
      }
    }
  }

  // 6. Compensation / CTC / Stipend
  let compensation = "";
  const compPatterns = [
    /(?:Annual\s*CTC|Total\s*CTC|CTC|Salary|Package|Stipend|Compensation|Remuneration|Pay)\s*[:\-–]\s*([^\n.;]{2,55})/i,
    /((?:Rs\.?|INR|₹)\s*[\d,]+(?:\.\d+)?(?:\s*(?:\/\-|per\s*month|per\s*annum|LPA|p\.a\.|p\.m\.|monthly|annually))?)/i,
  ];
  for (const rx of compPatterns) {
    const m = normalized.match(rx);
    if (m && m[1]) {
      const cleaned = cleanField(m[1]);
      if (cleaned.length >= 2) {
        compensation = cleaned;
        break;
      }
    }
  }

  // 7. Offer Type detection
  const lower = normalized.toLowerCase();
  let offerType: OfferAnalysis["offerType"] = "FULL_TIME";
  if (/\b(campus|college|university|2\s*months?\s*training|two\s*months?\s*training|no\s*stipend)\b/i.test(lower)) {
    offerType = "COLLEGE_RECRUITING";
  } else if (/\b(intern|internship|stipend|trainee)\b/i.test(lower)) {
    offerType = "INTERNSHIP";
  } else if (/\b(director|vp|vice president|chief|head of|cxo|cmo|cto|ceo)\b/i.test(lower)) {
    offerType = "EXECUTIVE";
  }

  // 8. Highlights
  const highlights: string[] = [];
  if (role) highlights.push(`Role: ${role}`);
  if (department) highlights.push(`Department: ${department}`);
  if (joiningDate) highlights.push(`Joining Date: ${joiningDate}`);
  if (compensation) highlights.push(`Compensation: ${compensation}`);
  if (highlights.length === 0) {
    highlights.push(...lines.slice(0, 4));
  }

  return {
    candidateName,
    email,
    role,
    department,
    joiningDate,
    compensation,
    offerType,
    highlights,
    rawTextPreview: lines.join("\n").slice(0, 1500),
  };
}

/**
 * Analyze an uploaded Resume PDF to extract candidate email, name, and phone.
 */
export function analyzeResumeText(text: string): ResumeAnalysis {
  const normalized = text.replace(/\r\n/g, "\n").replace(/\u00a0/g, " ");
  const lines = normalized
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/^--\s*\d+\s+of\s+\d+\s*--$/i.test(l));

  const allEmails = extractEmails(normalized);
  const email = allEmails[0] || "";

  let phone = "";
  const phoneMatch = normalized.match(/(?:\+?\d{1,3}[\s\-]?)?(?:\(?\d{3,5}\)?[\s\-]?)?\d{5}[\s\-]?\d{5}/);
  if (phoneMatch) {
    phone = phoneMatch[0].trim();
  }

  let candidateName = "";
  const explicitName = normalized.match(/(?:Name|Candidate)\s*[:\-–]\s*([A-Z][a-zA-Z.\s]{1,45})/i);
  if (explicitName && explicitName[1]) {
    candidateName = cleanField(explicitName[1]);
  } else {
    // Usually the first prominent short line in a resume is the candidate's name
    for (const line of lines.slice(0, 5)) {
      if (
        line.length >= 3 &&
        line.length <= 42 &&
        !line.includes("@") &&
        !/resume|curriculum|vitae|cv|profile|summary|contact|phone|address/i.test(line) &&
        /^[A-Za-z.\s]+$/.test(line)
      ) {
        candidateName = cleanField(line);
        break;
      }
    }
  }

  return {
    candidateName,
    email,
    allEmails,
    phone,
    rawTextPreview: lines.join("\n").slice(0, 1200),
  };
}

/**
 * Parse an uploaded Excel/CSV sheet of College Recruiting candidates.
 */
export function parseCollegeExcelBuffer(buffer: Buffer): CollegeCandidateRow[] {
  const workbook = XLSX.read(buffer, { type: "buffer" });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: "" });

  const findCol = (row: Record<string, any>, patterns: RegExp[]): string => {
    for (const key of Object.keys(row)) {
      const normalizedKey = key.trim().toLowerCase();
      if (patterns.some((p) => p.test(normalizedKey))) {
        const val = row[key];
        if (val !== undefined && val !== null && String(val).trim() !== "") {
          return String(val).trim();
        }
      }
    }
    return "";
  };

  const candidates: CollegeCandidateRow[] = [];
  rawRows.forEach((row, index) => {
    const email = findCol(row, [/^e[\s\-_]?mail/i, /mail[\s\-_]?id/i, /email/i]).toLowerCase();
    const candidateName = findCol(row, [/^(candidate|student|full)?[\s\-_]?name$/i, /name/i]);
    const college = findCol(row, [/college/i, /institution/i, /university/i, /campus/i]);
    const domain = findCol(row, [/domain/i, /role/i, /track/i, /department/i, /designation/i, /stream/i]);
    const joiningDate = findCol(row, [/joining/i, /doj/i, /start[\s\-_]?date/i]);

    if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      candidates.push({
        rowNumber: index + 2,
        candidateName: candidateName || email.split("@")[0],
        email,
        college: college || "Campus Partner Institution",
        domain: domain || "Software & Technology",
        joiningDate: joiningDate || undefined,
      });
    }
  });

  return candidates;
}

/**
 * Generate a formatted greeting subject & body tailored to the Offer Letter PDF content.
 */
export function generateOfferGreetingDraft(params: {
  candidateName?: string;
  role?: string;
  department?: string;
  college?: string;
  joiningDate?: string;
  compensation?: string;
  offerType?: OfferType;
  senderName?: string;
  senderDesignation?: string;
}): { subject: string; greetingBody: string } {
  const name = params.candidateName?.trim() || "Candidate";
  const role = params.role?.trim() || (params.offerType === "INTERNSHIP" ? "Intern" : params.offerType === "COLLEGE_RECRUITING" ? "Graduate Trainee" : "Team Member");
  const isCollege = params.offerType === "COLLEGE_RECRUITING";
  const isIntern = params.offerType === "INTERNSHIP";
  const isExec = params.offerType === "EXECUTIVE";
  const signOffName = params.senderName?.trim() || "HR & Campus Recruitment Team";
  const signOffRole = params.senderDesignation?.trim() || "INZOVATE TECHNOLOGIES PRIVATE LIMITED";

  if (isCollege) {
    const collegeName = params.college?.trim();
    const collegePhrase = collegeName ? ` from ${collegeName}` : "";
    const subject = `Campus Recruitment Offer Letter – ${role} (2-Month Training Program) | INZOVATE TECHNOLOGIES PRIVATE LIMITED`;

    const greetingBody = `Dear ${name},

Warm greetings from INZOVATE TECHNOLOGIES PRIVATE LIMITED!

Congratulations! Following our Campus Recruitment evaluation${collegePhrase}, we are pleased to extend an official Training-to-Hire Offer to you in the ${role} domain at INZOVATE TECHNOLOGIES PRIVATE LIMITED.

Key Terms & Mandatory Program Guidelines:
• Role / Domain: ${role}${collegeName ? `\n• Institution / College: ${collegeName}` : ""}
• Training Duration: 2 Months Mandatory Training Program
• Stipend / Salary Policy: During this 2-month training period, there will be NO stipend and NO salary provided.
• Work Mode: Work From Home (Remote)
• Full-Time Conversion: Upon successful completion of the 2-month training period, your conversion to a Full-Time Employee will be determined strictly based on your performance evaluation.
• Date of Joining: Your exact Date of Joining and onboarding schedule will be intimated by our HR & Onboarding Team shortly.

Mandatory Approval Requirement:
Please find your official Offer Letter attached as a PDF document to this email. Kindly note that this offer will ONLY be considered approved and valid once you reply to this email with a duly signed copy of the attached Offer Letter. Offers without a signed return email will not be treated as approved.

We look forward to receiving your signed acceptance and welcoming you to Inzovate Technologies!

Warm regards,
${signOffName}
${signOffRole}
INZOVATE TECHNOLOGIES PRIVATE LIMITED`;

    return { subject, greetingBody };
  }

  const subject = isIntern
    ? `Official Internship Offer Letter – ${role} | INZOVATE TECHNOLOGIES PRIVATE LIMITED`
    : `Official Offer of Employment – ${role} | INZOVATE TECHNOLOGIES PRIVATE LIMITED`;

  const detailLines: string[] = [];
  if (params.role?.trim()) detailLines.push(`• Position / Role: ${params.role.trim()}`);
  if (params.department?.trim()) detailLines.push(`• Department: ${params.department.trim()}`);
  if (params.joiningDate?.trim()) detailLines.push(`• Expected Joining Date: ${params.joiningDate.trim()}`);
  if (params.compensation?.trim()) {
    detailLines.push(`• ${isIntern ? "Stipend / Terms" : "Compensation"}: ${params.compensation.trim()}`);
  }

  const summaryBlock =
    detailLines.length > 0
      ? `\nKey Highlights from Your Offer Letter:\n${detailLines.join("\n")}\n`
      : "";

  const openingLine = isIntern
    ? `Congratulations! Following our evaluation and discussions, we are delighted to extend an official Internship Offer to you for the role of ${role} at INZOVATE TECHNOLOGIES PRIVATE LIMITED.`
    : isExec
    ? `We are pleased and honored to extend an official Offer of Appointment for the leadership role of ${role} at INZOVATE TECHNOLOGIES PRIVATE LIMITED.`
    : `Congratulations! Following our recent interviews and discussions, we are thrilled to extend an official Offer of Employment to you for the position of ${role} at INZOVATE TECHNOLOGIES PRIVATE LIMITED.`;

  const greetingBody = `Dear ${name},

Warm greetings from INZOVATE TECHNOLOGIES PRIVATE LIMITED!

${openingLine}
${summaryBlock}
Please find your official Offer Letter attached as a PDF document to this email. Kindly review all terms, policies, and onboarding details outlined in the attached document carefully.

To confirm your acceptance, please reply to this email with a signed copy of the Offer Letter or your formal acceptance confirmation at your earliest convenience. Should you have any questions regarding your role or onboarding schedule, feel free to reach out to us directly.

We look forward to welcoming you to Inzovate Technologies and building impactful innovations together!

Warm regards,
${signOffName}
${signOffRole}
INZOVATE TECHNOLOGIES PRIVATE LIMITED`;

  return { subject, greetingBody };
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Build the complete enterprise HTML email wrapping the customized greeting & company logo.
 */
export function buildOfferLetterEmailHtml(params: {
  greetingBody: string;
  logoSrc: string; // "cid:inzovate-logo" for SMTP or "/logo.png" for browser preview
  includeLogo?: boolean;
  offerFileName?: string;
  role?: string;
  college?: string;
  offerType?: OfferType;
  joiningDate?: string;
  compensation?: string;
}): string {
  const includeLogo = params.includeLogo !== false;
  const isCollege = params.offerType === "COLLEGE_RECRUITING";
  const paragraphs = params.greetingBody
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map(
      (block) =>
        `<p style="margin: 0 0 14px 0; color: #1e293b; font-size: 14.5px; line-height: 1.7;">${escapeHtml(
          block
        ).replace(/\n/g, "<br/>")}</p>`
    )
    .join("");

  const hasMetaCard = Boolean(
    isCollege || params.role?.trim() || params.college?.trim() || params.joiningDate?.trim() || params.compensation?.trim()
  );
  const metaRows = [
    params.role?.trim()
      ? `<tr><td style="padding: 6px 10px; color: #64748b; font-size: 12.5px; font-weight: 600;">${isCollege ? "Domain / Track" : "Position"}</td><td style="padding: 6px 10px; color: #0f172a; font-size: 13px; font-weight: 700;">${escapeHtml(
          params.role.trim()
        )}</td></tr>`
      : "",
    params.college?.trim()
      ? `<tr><td style="padding: 6px 10px; color: #64748b; font-size: 12.5px; font-weight: 600;">College / Institution</td><td style="padding: 6px 10px; color: #0f172a; font-size: 13px; font-weight: 700;">${escapeHtml(
          params.college.trim()
        )}</td></tr>`
      : "",
    isCollege
      ? `<tr><td style="padding: 6px 10px; color: #64748b; font-size: 12.5px; font-weight: 600;">Training &amp; Work Mode</td><td style="padding: 6px 10px; color: #0f172a; font-size: 13px; font-weight: 700;">2 Months Training • Work From Home (Remote)</td></tr>`
      : "",
    isCollege
      ? `<tr><td style="padding: 6px 10px; color: #64748b; font-size: 12.5px; font-weight: 600;">Stipend &amp; Salary</td><td style="padding: 6px 10px; color: #dc2626; font-size: 13px; font-weight: 700;">No Stipend &amp; No Salary during 2-Month Training (Performance-Based Full-Time Conversion)</td></tr>`
      : "",
    isCollege
      ? `<tr><td style="padding: 6px 10px; color: #64748b; font-size: 12.5px; font-weight: 600;">Date of Joining</td><td style="padding: 6px 10px; color: #0f172a; font-size: 13px; font-weight: 700;">${escapeHtml(
          params.joiningDate?.trim() || "Will be intimated by HR / Onboarding Team"
        )}</td></tr>`
      : params.joiningDate?.trim()
      ? `<tr><td style="padding: 6px 10px; color: #64748b; font-size: 12.5px; font-weight: 600;">Joining Date</td><td style="padding: 6px 10px; color: #0f172a; font-size: 13px; font-weight: 700;">${escapeHtml(
          params.joiningDate.trim()
        )}</td></tr>`
      : "",
    !isCollege && params.compensation?.trim()
      ? `<tr><td style="padding: 6px 10px; color: #64748b; font-size: 12.5px; font-weight: 600;">Compensation</td><td style="padding: 6px 10px; color: #059669; font-size: 13px; font-weight: 700;">${escapeHtml(
          params.compensation.trim()
        )}</td></tr>`
      : "",
  ]
    .filter(Boolean)
    .join("");

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin: 0; padding: 24px 12px; background-color: #f1f5f9; font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <div style="max-width: 640px; margin: 0 auto; background-color: #ffffff; border-radius: 14px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 10px 28px rgba(15, 23, 42, 0.08);">
    <!-- Brand Header -->
    <div style="background: linear-gradient(135deg, #071A38 0%, #0F2D5C 60%, #1769FF 100%); padding: 24px 28px; color: #ffffff;">
      <table width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          ${
            includeLogo
              ? `<td width="64" valign="middle" style="padding-right: 16px;">
                  <div style="width: 56px; height: 56px; background: #ffffff; border-radius: 12px; padding: 6px; text-align: center; box-shadow: 0 4px 12px rgba(0,0,0,0.2);">
                    <img src="${params.logoSrc}" alt="Inzovate Logo" width="44" height="44" style="display: block; width: 44px; height: 44px; object-fit: contain;" />
                  </div>
                </td>`
              : ""
          }
          <td valign="middle">
            <div style="font-size: 11px; letter-spacing: 1.6px; text-transform: uppercase; color: #7dd3fc; font-weight: 700; margin-bottom: 4px;">
              Official Offer Dispatch
            </div>
            <div style="font-size: 18px; font-weight: 800; letter-spacing: 0.3px; color: #ffffff;">
              INZOVATE TECHNOLOGIES PRIVATE LIMITED
            </div>
            <div style="font-size: 12px; color: #cbd5e1; margin-top: 3px;">
              “Code the Future with Inzovate.” • Chennai, Tamil Nadu
            </div>
          </td>
        </tr>
      </table>
    </div>

    <!-- Main Body -->
    <div style="padding: 28px;">
      ${paragraphs}

      ${
        hasMetaCard
          ? `<div style="margin: 20px 0; background-color: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #1769FF; border-radius: 10px; padding: 14px 16px;">
              <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #1769FF; font-weight: 800; margin-bottom: 8px;">
                Offer Overview
              </div>
              <table width="100%" cellpadding="0" cellspacing="0" border="0">
                ${metaRows}
              </table>
            </div>`
          : ""
      }

      ${
        params.offerFileName
          ? `<div style="margin-top: 18px; padding: 12px 16px; background-color: #eff6ff; border: 1px dashed #93c5fd; border-radius: 10px; font-size: 13px; color: #1e40af;">
              <strong>📎 Attached Document:</strong> ${escapeHtml(params.offerFileName)}
            </div>`
          : ""
      }
    </div>

    <!-- Footer -->
    <div style="background-color: #f8fafc; border-top: 1px solid #e2e8f0; padding: 16px 28px; text-align: center;">
      <p style="margin: 0; font-size: 11.5px; color: #64748b;">
        This is an official communication from <strong>INZOVATE TECHNOLOGIES PRIVATE LIMITED</strong>.
      </p>
      <p style="margin: 4px 0 0 0; font-size: 11px; color: #94a3b8;">
        hr@inzovate-technologies.com • https://hrms.inzovate-technologies.com
      </p>
    </div>
  </div>
</body>
</html>`;
}


export interface SearchCollectedResult {
  summary: string;
  collectedFields: Array<{ label: string; value: string }>;
  matchingSnippets: string[];
  suggestedGreetingSnippet?: string;
}

/**
 * ChatGPT-style Content Search & Smart Data Collector across Offer Letter PDF, Resume PDF, and Excel rows.
 */
export function searchOfferContent(params: {
  query: string;
  offerText?: string;
  resumeText?: string;
  excelRows?: CollegeCandidateRow[];
}): SearchCollectedResult {
  const q = (params.query || "").trim();
  const qLower = q.toLowerCase();
  const offerText = params.offerText || "";
  const resumeText = params.resumeText || "";
  const excelRows = params.excelRows || [];

  const collectedFields: Array<{ label: string; value: string }> = [];
  const matchingSnippets: string[] = [];

  const offerAnalysis = offerText ? analyzeOfferLetterText(offerText) : null;
  const resumeAnalysis = resumeText ? analyzeResumeText(resumeText) : null;

  if (offerAnalysis) {
    if (offerAnalysis.candidateName) collectedFields.push({ label: "Candidate Name", value: offerAnalysis.candidateName });
    if (offerAnalysis.role) collectedFields.push({ label: "Role / Domain", value: offerAnalysis.role });
    if (offerAnalysis.department) collectedFields.push({ label: "Department", value: offerAnalysis.department });
    if (offerAnalysis.joiningDate) collectedFields.push({ label: "Joining Date", value: offerAnalysis.joiningDate });
    if (offerAnalysis.compensation) collectedFields.push({ label: "Compensation / Stipend", value: offerAnalysis.compensation });
    if (offerAnalysis.email) collectedFields.push({ label: "Offer Email", value: offerAnalysis.email });
  }
  if (resumeAnalysis) {
    if (resumeAnalysis.email) collectedFields.push({ label: "Resume Email", value: resumeAnalysis.email });
    if (resumeAnalysis.phone) collectedFields.push({ label: "Resume Phone", value: resumeAnalysis.phone });
  }

  // Search lines in Offer + Resume
  const combinedLines = [
    ...offerText.split("\n").map((l) => ({ src: "Offer PDF", text: l.trim() })),
    ...resumeText.split("\n").map((l) => ({ src: "Resume PDF", text: l.trim() })),
  ].filter((item) => item.text.length > 2);

  const keywords = qLower
    .split(/[\s,;?]+/)
    .filter((w) => w.length >= 2 && !["what", "is", "the", "in", "for", "from", "and", "find", "show", "get", "me", "all", "details", "check"].includes(w));

  for (const item of combinedLines) {
    const lineLower = item.text.toLowerCase();
    if (keywords.length === 0 || keywords.some((kw) => lineLower.includes(kw))) {
      if (matchingSnippets.length < 12) {
        matchingSnippets.push(`[${item.src}] ${item.text}`);
      }
    }
  }

  // Search Excel rows if present
  if (excelRows.length > 0) {
    const matchedRows =
      keywords.length === 0
        ? excelRows
        : excelRows.filter((r) =>
            keywords.some(
              (kw) =>
                r.candidateName.toLowerCase().includes(kw) ||
                r.email.toLowerCase().includes(kw) ||
                r.college.toLowerCase().includes(kw) ||
                r.domain.toLowerCase().includes(kw)
            )
          );

    collectedFields.push({
      label: "Excel Candidates Matched",
      value: `${matchedRows.length} of ${excelRows.length} candidates`,
    });

    for (const r of matchedRows.slice(0, 8)) {
      matchingSnippets.push(`[Excel #${r.rowNumber}] ${r.candidateName} (${r.email}) — ${r.college} | ${r.domain}`);
    }
  }

  let suggestedGreetingSnippet: string | undefined;
  if (/college|campus|training|stipend|wfh|work from home|signature|approval/i.test(qLower)) {
    suggestedGreetingSnippet =
      "• Training Duration: 2 Months Mandatory Training (Work From Home)\n• Stipend / Salary: No Stipend & No Salary during the 2-month training\n• Conversion: Full-Time Employment based on performance evaluation\n• Date of Joining: Will be intimated by our HR / Onboarding Team\n• Approval: Offer is valid ONLY upon receiving your signed copy via return email.";
  }

  const summary =
    matchingSnippets.length > 0 || collectedFields.length > 0
      ? `Found ${collectedFields.length} structured data points and ${matchingSnippets.length} matching lines for "${q || "All Content"}".`
      : `No direct matches found for "${q}". Try uploading an Offer Letter PDF, Resume PDF, or College Excel sheet first, or search keywords like "stipend", "role", "date", or a college name.`;

  return {
    summary,
    collectedFields,
    matchingSnippets,
    suggestedGreetingSnippet,
  };
}
