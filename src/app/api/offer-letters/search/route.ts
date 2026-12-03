import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import { canAccessOfferLetters, searchOfferContent } from "@/lib/offer-letter";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const token = authHeader?.startsWith("Bearer ")
      ? authHeader.slice(7)
      : req.cookies.get("inzovate_session")?.value;

    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const session = verifyToken(token);
    if (!session) return NextResponse.json({ error: "Invalid session" }, { status: 401 });

    if (!canAccessOfferLetters(session.role)) {
      return NextResponse.json(
        { error: "Access Denied: Restricted to Founder, Director, and HR." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const result = searchOfferContent({
      query: body.query || "",
      offerText: body.offerText || "",
      resumeText: body.resumeText || "",
      excelRows: Array.isArray(body.excelRows) ? body.excelRows : [],
    });

    return NextResponse.json({ success: true, result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Search failed." }, { status: 500 });
  }
}
