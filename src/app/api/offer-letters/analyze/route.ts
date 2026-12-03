import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import {
  analyzeOfferLetterText,
  analyzeResumeText,
  canAccessOfferLetters,
  extractTextFromBuffer,
  generateOfferGreetingDraft,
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

export async function POST(req: NextRequest) {
  try {
    const session = getSessionFromReq(req);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized. Please log in." }, { status: 401 });
    }

    if (!canAccessOfferLetters(session.role)) {
      return NextResponse.json(
        { error: "Access Denied: Only Founder, Managing Director, and HR Manager can access Offer Letter Dispatch." },
        { status: 403 }
      );
    }

    const formData = await req.formData();
    const offerPdf = formData.get("offerPdf") as File | null;
    const resumePdf = formData.get("resumePdf") as File | null;
    const templateTypeOverride = formData.get("templateType") as string | null;

    if (!offerPdf && !resumePdf) {
      return NextResponse.json(
        { error: "Please upload an Offer Letter PDF or a Resume PDF to analyze." },
        { status: 400 }
      );
    }

    let offerAnalysis = null;
    if (offerPdf && offerPdf.size > 0) {
      const offerBuffer = Buffer.from(await offerPdf.arrayBuffer());
      const offerText = await extractTextFromBuffer(offerBuffer, offerPdf.name);
      offerAnalysis = analyzeOfferLetterText(offerText);
    }

    let resumeAnalysis = null;
    if (resumePdf && resumePdf.size > 0) {
      const resumeBuffer = Buffer.from(await resumePdf.arrayBuffer());
      const resumeText = await extractTextFromBuffer(resumeBuffer, resumePdf.name);
      resumeAnalysis = analyzeResumeText(resumeText);
    }

    const candidateName = offerAnalysis?.candidateName || resumeAnalysis?.candidateName || "";
    const toEmail = resumeAnalysis?.email || offerAnalysis?.email || "";
    const role = offerAnalysis?.role || "";
    const department = offerAnalysis?.department || "";
    const joiningDate = offerAnalysis?.joiningDate || "";
    const compensation = offerAnalysis?.compensation || "";
    const offerType =
      (templateTypeOverride as "FULL_TIME" | "INTERNSHIP" | "EXECUTIVE" | null) ||
      offerAnalysis?.offerType ||
      "FULL_TIME";

    const draft = generateOfferGreetingDraft({
      candidateName,
      role,
      department,
      joiningDate,
      compensation,
      offerType,
      senderName: session.fullName,
      senderDesignation: session.designation || "INZOVATE TECHNOLOGIES PRIVATE LIMITED",
    });

    return NextResponse.json({
      success: true,
      offerAnalysis,
      resumeAnalysis,
      draft: {
        toEmail,
        candidateName,
        role,
        department,
        joiningDate,
        compensation,
        offerType,
        subject: draft.subject,
        greetingBody: draft.greetingBody,
      },
    });
  } catch (err: any) {
    console.error("[OFFER LETTER ANALYZE ERROR]", err);
    return NextResponse.json(
      { error: err.message || "Failed to analyze uploaded PDF document." },
      { status: 500 }
    );
  }
}
