import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { EmailAttachment, sendEmail } from "@/lib/email";
import {
  buildOfferLetterEmailHtml,
  canAccessOfferLetters,
  CollegeCandidateRow,
  generateOfferGreetingDraft,
  OfferType,
  parseCollegeExcelBuffer,
} from "@/lib/offer-letter";

export const dynamic = "force-dynamic";

function getSessionFromReq(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.slice(7)
    : req.cookies.get("inzovate_session")?.value;

  if (!token) return null;
  return verifyToken(token);
}

function parseEmailList(raw?: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(/[,;\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
}

function matchPdfForCandidate(
  candidate: CollegeCandidateRow,
  pdfs: Array<{ name: string; buffer: Buffer; type: string }>
): { name: string; buffer: Buffer; type: string } | null {
  if (pdfs.length === 0) return null;
  if (pdfs.length === 1) return pdfs[0];

  const nameTokens = candidate.candidateName
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length >= 3);
  const emailPrefix = candidate.email.split("@")[0].toLowerCase();

  for (const pdf of pdfs) {
    const lowerFile = pdf.name.toLowerCase();
    if (lowerFile.includes(emailPrefix)) return pdf;
    if (nameTokens.length > 0 && nameTokens.every((t) => lowerFile.includes(t))) return pdf;
  }
  for (const pdf of pdfs) {
    const lowerFile = pdf.name.toLowerCase();
    if (nameTokens.some((t) => lowerFile.includes(t))) return pdf;
  }

  return pdfs[0];
}

/**
 * PUT: Parse an uploaded Excel/CSV sheet of College Recruiting candidates.
 */
export async function PUT(req: NextRequest) {
  try {
    const session = getSessionFromReq(req);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!canAccessOfferLetters(session.role)) {
      return NextResponse.json(
        { error: "Access Denied: Restricted to Founder, Director, and HR." },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    const excelFile = formData.get("excelFile") as File | null;
    if (!excelFile || excelFile.size === 0) {
      return NextResponse.json({ error: "Please upload an Excel (.xlsx, .xls, .csv) file." }, { status: 400 });
    }

    const buffer = Buffer.from(await excelFile.arrayBuffer());
    const candidates = parseCollegeExcelBuffer(buffer);

    if (candidates.length === 0) {
      return NextResponse.json(
        {
          error:
            "No valid candidate rows with Email IDs were found. Ensure your Excel has columns like Name, Email, College, and Domain.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      fileName: excelFile.name,
      count: candidates.length,
      candidates,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to parse Excel sheet." }, { status: 500 });
  }
}

/**
 * POST: Send individual personalized Offer Letter emails to all selected candidates from Excel.
 */
export async function POST(req: NextRequest) {
  try {
    const session = getSessionFromReq(req);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!canAccessOfferLetters(session.role)) {
      return NextResponse.json(
        { error: "Access Denied: Only Founder, Managing Director, and HR Manager can dispatch Offer Letters." },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    const candidatesRaw = (formData.get("candidatesJson") as string) || "[]";
    const candidates: CollegeCandidateRow[] = JSON.parse(candidatesRaw);

    if (!Array.isArray(candidates) || candidates.length === 0) {
      return NextResponse.json({ error: "No candidates selected for dispatch." }, { status: 400 });
    }

    const ccList = parseEmailList(formData.get("cc") as string);
    const bccList = parseEmailList(formData.get("bcc") as string);
    const replyTo = ((formData.get("replyTo") as string) || "").trim();
    const includeLogo = ((formData.get("includeLogo") as string) ?? "true") !== "false";
    const offerType = ((formData.get("offerType") as string) || "COLLEGE_RECRUITING") as OfferType;

    // Collect uploaded Offer Letter PDFs (single shared PDF or multiple per-student PDFs)
    const offerPdfFiles = formData.getAll("offerPdfs") as File[];
    const loadedPdfs: Array<{ name: string; buffer: Buffer; type: string }> = [];
    for (const f of offerPdfFiles) {
      if (f && f.size > 0) {
        loadedPdfs.push({
          name: f.name || "Offer-Letter.pdf",
          buffer: Buffer.from(await f.arrayBuffer()),
          type: f.type || "application/pdf",
        });
      }
    }

    if (loadedPdfs.length === 0) {
      return NextResponse.json(
        { error: "Please upload at least one Offer Letter PDF to attach to the emails." },
        { status: 400 }
      );
    }

    // Load logo once
    let logoBuffer: Buffer | null = null;
    if (includeLogo) {
      const logoCandidates = [
        path.join(process.cwd(), "public", "logo.png"),
        path.join(process.cwd(), "src", "app", "icon.png"),
      ];
      for (const lp of logoCandidates) {
        if (fs.existsSync(lp)) {
          logoBuffer = fs.readFileSync(lp);
          break;
        }
      }
    }

    const results: Array<{
      email: string;
      candidateName: string;
      college: string;
      domain: string;
      status: "SENT" | "FAILED";
      error?: string;
    }> = [];

    for (const candidate of candidates) {
      const matchedPdf = matchPdfForCandidate(candidate, loadedPdfs);
      const draft = generateOfferGreetingDraft({
        candidateName: candidate.candidateName,
        role: candidate.domain,
        college: candidate.college,
        joiningDate: candidate.joiningDate || "To be intimated by HR / Onboarding Team",
        offerType,
        senderName: session.fullName,
        senderDesignation: session.designation || "INZOVATE TECHNOLOGIES PRIVATE LIMITED",
      });

      const attachments: EmailAttachment[] = [];
      if (matchedPdf) {
        attachments.push({
          filename: matchedPdf.name,
          content: matchedPdf.buffer,
          contentType: matchedPdf.type,
        });
      }
      if (logoBuffer) {
        attachments.push({
          filename: "inzovate-logo.png",
          content: logoBuffer,
          contentType: "image/png",
          cid: "inzovate-logo",
        });
      }

      const html = buildOfferLetterEmailHtml({
        greetingBody: draft.greetingBody,
        logoSrc: "cid:inzovate-logo",
        includeLogo,
        offerFileName: matchedPdf?.name,
        role: candidate.domain,
        college: candidate.college,
        offerType,
        joiningDate: candidate.joiningDate || "Will be intimated by HR / Onboarding Team",
      });

      const sendRes = await sendEmail({
        to: candidate.email,
        cc: ccList.length > 0 ? ccList : undefined,
        bcc: bccList.length > 0 ? bccList : undefined,
        replyTo: replyTo || session.email,
        subject: draft.subject,
        html,
        attachments,
      });

      if (sendRes.success) {
        results.push({
          email: candidate.email,
          candidateName: candidate.candidateName,
          college: candidate.college,
          domain: candidate.domain,
          status: "SENT",
        });

        await prisma.auditLog.create({
          data: {
            userId: session.id,
            userEmail: session.email,
            action: "OFFER_LETTER_EMAIL_SENT",
            module: "OFFER_LETTER",
            details: JSON.stringify({
              to: candidate.email,
              cc: ccList.join(", "),
              candidateName: candidate.candidateName,
              college: candidate.college,
              role: candidate.domain,
              subject: draft.subject,
              fileName: matchedPdf?.name || "Offer-Letter.pdf",
              sentBy: session.fullName,
              bulkMode: true,
            }),
            ipAddress: req.headers.get("x-forwarded-for") || "127.0.0.1",
          },
        });
      } else {
        results.push({
          email: candidate.email,
          candidateName: candidate.candidateName,
          college: candidate.college,
          domain: candidate.domain,
          status: "FAILED",
          error: sendRes.error || "SMTP delivery failed",
        });
      }
    }

    const sentCount = results.filter((r) => r.status === "SENT").length;
    const failedCount = results.length - sentCount;

    await prisma.notification.create({
      data: {
        userId: session.id,
        title: "Bulk Campus Offer Dispatch Complete",
        message: `Sent ${sentCount} individual offer letter emails (${failedCount} failed).`,
        type: failedCount === 0 ? "SUCCESS" : "WARNING",
        link: "/offer-letters",
      },
    });

    return NextResponse.json({
      success: true,
      sentCount,
      failedCount,
      results,
    });
  } catch (err: any) {
    console.error("[BULK OFFER SEND ERROR]", err);
    return NextResponse.json({ error: err.message || "Bulk dispatch failed." }, { status: 500 });
  }
}
