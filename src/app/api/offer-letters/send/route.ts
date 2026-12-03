import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { verifyToken } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { EmailAttachment, sendEmail } from "@/lib/email";
import { buildOfferLetterEmailHtml, canAccessOfferLetters, OfferType } from "@/lib/offer-letter";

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

export async function GET(req: NextRequest) {
  try {
    const session = getSessionFromReq(req);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!canAccessOfferLetters(session.role)) {
      return NextResponse.json(
        { error: "Access Denied: Restricted to Founder, Director, and HR." },
        { status: 403 }
      );
    }

    const logs = await prisma.auditLog.findMany({
      where: { module: "OFFER_LETTER" },
      orderBy: { timestamp: "desc" },
      take: 25,
    });

    return NextResponse.json({ success: true, logs });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to load dispatch history." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = getSessionFromReq(req);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized. Please log in." }, { status: 401 });
    }
    if (!canAccessOfferLetters(session.role)) {
      return NextResponse.json(
        { error: "Access Denied: Only Founder, Managing Director, and HR Manager can dispatch Offer Letters." },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    const toRaw = (formData.get("to") as string) || "";
    const ccRaw = (formData.get("cc") as string) || "";
    const bccRaw = (formData.get("bcc") as string) || "";
    const replyTo = ((formData.get("replyTo") as string) || "").trim();
    const subject = ((formData.get("subject") as string) || "").trim();
    const greetingBody = ((formData.get("greetingBody") as string) || "").trim();
    const includeLogo = ((formData.get("includeLogo") as string) ?? "true") !== "false";

    const candidateName = ((formData.get("candidateName") as string) || "").trim();
    const role = ((formData.get("role") as string) || "").trim();
    const college = ((formData.get("college") as string) || "").trim();
    const offerType = ((formData.get("offerType") as string) || "FULL_TIME") as OfferType;
    const joiningDate = ((formData.get("joiningDate") as string) || "").trim();
    const compensation = ((formData.get("compensation") as string) || "").trim();

    const toEmails = parseEmailList(toRaw);
    if (toEmails.length === 0) {
      return NextResponse.json(
        { error: "Please enter a valid candidate email address in the 'To' field (or upload a Resume PDF)." },
        { status: 400 }
      );
    }
    if (!subject) {
      return NextResponse.json({ error: "Email subject is required." }, { status: 400 });
    }
    if (!greetingBody) {
      return NextResponse.json({ error: "Email greeting message is required." }, { status: 400 });
    }

    const offerPdf = formData.get("offerPdf") as File | null;
    if (!offerPdf || offerPdf.size === 0) {
      return NextResponse.json(
        { error: "Please upload the Offer Letter PDF before sending." },
        { status: 400 }
      );
    }

    const attachments: EmailAttachment[] = [];

    // 1. Primary Offer Letter PDF attachment
    const offerBuffer = Buffer.from(await offerPdf.arrayBuffer());
    attachments.push({
      filename: offerPdf.name || "Offer-Letter.pdf",
      content: offerBuffer,
      contentType: offerPdf.type || "application/pdf",
    });

    // 2. Optional extra supporting attachments
    const extraFiles = formData.getAll("extraFiles") as File[];
    for (const file of extraFiles) {
      if (file && file.size > 0) {
        attachments.push({
          filename: file.name,
          content: Buffer.from(await file.arrayBuffer()),
          contentType: file.type || "application/octet-stream",
        });
      }
    }

    // 3. Inline Company Logo (logo.png)
    if (includeLogo) {
      const logoCandidates = [
        path.join(process.cwd(), "public", "logo.png"),
        path.join(process.cwd(), "src", "app", "icon.png"),
      ];
      for (const logoPath of logoCandidates) {
        if (fs.existsSync(logoPath)) {
          attachments.push({
            filename: "inzovate-logo.png",
            content: fs.readFileSync(logoPath),
            contentType: "image/png",
            cid: "inzovate-logo",
          });
          break;
        }
      }
    }

    const html = buildOfferLetterEmailHtml({
      greetingBody,
      logoSrc: "cid:inzovate-logo",
      includeLogo,
      offerFileName: offerPdf.name,
      role,
      college,
      offerType,
      joiningDate,
      compensation,
    });

    const ccList = parseEmailList(ccRaw);
    const bccList = parseEmailList(bccRaw);

    const emailResult = await sendEmail({
      to: toEmails.join(", "),
      cc: ccList.length > 0 ? ccList : undefined,
      bcc: bccList.length > 0 ? bccList : undefined,
      replyTo: replyTo || session.email,
      subject,
      html,
      attachments,
    });

    if (!emailResult.success) {
      return NextResponse.json(
        {
          error: emailResult.error || "Failed to send Offer Letter email via SMTP.",
          simulated: emailResult.simulated,
        },
        { status: 500 }
      );
    }

    // Record Audit Log
    await prisma.auditLog.create({
      data: {
        userId: session.id,
        userEmail: session.email,
        action: "OFFER_LETTER_EMAIL_SENT",
        module: "OFFER_LETTER",
        details: JSON.stringify({
          to: toEmails.join(", "),
          cc: ccList.join(", "),
          bcc: bccList.join(", "),
          candidateName: candidateName || toEmails[0],
          role: role || "Offered Role",
          subject,
          fileName: offerPdf.name,
          messageId: emailResult.messageId,
          sentBy: session.fullName,
        }),
        ipAddress: req.headers.get("x-forwarded-for") || "127.0.0.1",
      },
    });

    // Notify sender
    await prisma.notification.create({
      data: {
        userId: session.id,
        title: "Offer Letter Dispatched",
        message: `Offer letter (${offerPdf.name}) sent to ${candidateName || toEmails[0]} (${toEmails[0]}).`,
        type: "SUCCESS",
        link: "/offer-letters",
      },
    });

    return NextResponse.json({
      success: true,
      messageId: emailResult.messageId,
      to: toEmails,
      cc: ccList,
      bcc: bccList,
    });
  } catch (err: any) {
    console.error("[OFFER LETTER SEND ERROR]", err);
    return NextResponse.json(
      { error: err.message || "Failed to dispatch Offer Letter email." },
      { status: 500 }
    );
  }
}
