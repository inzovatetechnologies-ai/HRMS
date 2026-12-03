"use client";

import React, { useState, useEffect, useCallback } from "react";
import AppLayout from "@/components/layout/AppLayout";
import {
  Mail,
  Upload,
  FileText,
  Sparkles,
  Send,
  Eye,
  Edit3,
  CheckCircle2,
  AlertCircle,
  UserCheck,
  Paperclip,
  X,
  RefreshCw,
  ShieldCheck,
  Clock,
  Loader2,
  Plus,
  GraduationCap,
  FileSpreadsheet,
  Search,
  Bookmark,
  Users,
  CheckSquare,
  Square,
} from "lucide-react";

type OfferType = "FULL_TIME" | "INTERNSHIP" | "EXECUTIVE" | "COLLEGE_RECRUITING";
type PageMode = "single" | "college_bulk";

interface DispatchLog {
  id: string;
  userEmail: string;
  details: string;
  timestamp: string;
}

interface CollegeCandidate {
  rowNumber: number;
  candidateName: string;
  email: string;
  college: string;
  domain: string;
  joiningDate?: string;
}

interface BulkResult {
  email: string;
  candidateName: string;
  college: string;
  domain: string;
  status: "SENT" | "FAILED";
  error?: string;
}

interface SearchResult {
  summary: string;
  collectedFields: Array<{ label: string; value: string }>;
  matchingSnippets: string[];
  suggestedGreetingSnippet?: string;
}

export default function OfferLettersPage() {
  const [pageMode, setPageMode] = useState<PageMode>("single");

  // Single Mode Files
  const [offerPdf, setOfferPdf] = useState<File | null>(null);
  const [resumePdf, setResumePdf] = useState<File | null>(null);
  const [extraFiles, setExtraFiles] = useState<File[]>([]);

  // College Bulk Mode Files & State
  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [bulkOfferPdfs, setBulkOfferPdfs] = useState<File[]>([]);
  const [excelCandidates, setExcelCandidates] = useState<CollegeCandidate[]>([]);
  const [selectedEmails, setSelectedEmails] = useState<string[]>([]);
  const [parsingExcel, setParsingExcel] = useState(false);
  const [bulkSending, setBulkSending] = useState(false);
  const [bulkResults, setBulkResults] = useState<BulkResult[]>([]);
  const [previewCandidate, setPreviewCandidate] = useState<CollegeCandidate | null>(null);

  const [analyzing, setAnalyzing] = useState(false);
  const [sending, setSending] = useState(false);
  const [activeTab, setActiveTab] = useState<"compose" | "preview">("compose");
  const [showAdvancedRecipients, setShowAdvancedRecipients] = useState(false);

  // Extracted / Editable Fields
  const [toEmail, setToEmail] = useState("");
  const [ccEmail, setCcEmail] = useState("");
  const [bccEmail, setBccEmail] = useState("");
  const [replyTo, setReplyTo] = useState("");

  const [candidateName, setCandidateName] = useState("");
  const [role, setRole] = useState("");
  const [department, setDepartment] = useState("");
  const [college, setCollege] = useState("");
  const [joiningDate, setJoiningDate] = useState("");
  const [compensation, setCompensation] = useState("");
  const [offerType, setOfferType] = useState<OfferType>("FULL_TIME");

  const [subject, setSubject] = useState(
    "Official Offer of Employment | INZOVATE TECHNOLOGIES PRIVATE LIMITED"
  );
  const [greetingBody, setGreetingBody] = useState(
    `Dear Candidate,\n\nWarm greetings from INZOVATE TECHNOLOGIES PRIVATE LIMITED!\n\nWe are pleased to share your official Offer Letter attached as a PDF document with this email. Kindly review the terms and respond with your confirmation at your earliest convenience.\n\nWarm regards,\nHR & Leadership Team\nINZOVATE TECHNOLOGIES PRIVATE LIMITED`
  );
  const [includeLogo, setIncludeLogo] = useState(true);

  const [extractedPreview, setExtractedPreview] = useState("");
  const [resumeExtractedPreview, setResumeExtractedPreview] = useState("");
  const [resumePhone, setResumePhone] = useState("");

  // ChatGPT-style Content Search & Data Collector
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<SearchResult | null>(null);
  const [savedNotes, setSavedNotes] = useState<string[]>([]);

  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [history, setHistory] = useState<DispatchLog[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  const fetchHistory = useCallback(async () => {
    try {
      setLoadingHistory(true);
      const res = await fetch("/api/offer-letters/send");
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setHistory(data.logs || []);
        }
      }
    } catch {
      // Ignore silent history fetch error
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const buildGreetingText = (opts: {
    name?: string;
    roleLabel?: string;
    dept?: string;
    collegeName?: string;
    doj?: string;
    comp?: string;
    type: OfferType;
  }) => {
    const name = opts.name?.trim() || "Candidate";
    const roleLabel =
      opts.roleLabel?.trim() ||
      (opts.type === "INTERNSHIP"
        ? "Intern"
        : opts.type === "COLLEGE_RECRUITING"
        ? "Graduate Trainee"
        : "Team Member");

    if (opts.type === "COLLEGE_RECRUITING") {
      const col = opts.collegeName?.trim();
      const colPhrase = col ? ` from ${col}` : "";
      return {
        subject: `Campus Recruitment Offer Letter – ${roleLabel} (2-Month Training Program) | INZOVATE TECHNOLOGIES PRIVATE LIMITED`,
        greetingBody: `Dear ${name},\n\nWarm greetings from INZOVATE TECHNOLOGIES PRIVATE LIMITED!\n\nCongratulations! Following our Campus Recruitment evaluation${colPhrase}, we are pleased to extend an official Training-to-Hire Offer to you in the ${roleLabel} domain at INZOVATE TECHNOLOGIES PRIVATE LIMITED.\n\nKey Terms & Mandatory Program Guidelines:\n• Role / Domain: ${roleLabel}${
          col ? `\n• Institution / College: ${col}` : ""
        }\n• Training Duration: 2 Months Mandatory Training Program\n• Stipend / Salary Policy: During this 2-month training period, there will be NO stipend and NO salary provided.\n• Work Mode: Work From Home (Remote)\n• Full-Time Conversion: Upon successful completion of the 2-month training period, your conversion to a Full-Time Employee will be determined strictly based on your performance evaluation.\n• Date of Joining: Your exact Date of Joining and onboarding schedule will be intimated by our HR & Onboarding Team shortly.\n\nMandatory Approval Requirement:\nPlease find your official Offer Letter attached as a PDF document to this email. Kindly note that this offer will ONLY be considered approved and valid once you reply to this email with a duly signed copy of the attached Offer Letter. Offers without a signed return email will not be treated as approved.\n\nWe look forward to receiving your signed acceptance and welcoming you to Inzovate Technologies!\n\nWarm regards,\nHR & Campus Recruitment Team\nINZOVATE TECHNOLOGIES PRIVATE LIMITED`,
      };
    }

    const isIntern = opts.type === "INTERNSHIP";
    const isExec = opts.type === "EXECUTIVE";
    const nextSubject = isIntern
      ? `Official Internship Offer Letter – ${roleLabel} | INZOVATE TECHNOLOGIES PRIVATE LIMITED`
      : `Official Offer of Employment – ${roleLabel} | INZOVATE TECHNOLOGIES PRIVATE LIMITED`;

    const detailLines: string[] = [];
    if (opts.roleLabel?.trim()) detailLines.push(`• Position / Role: ${opts.roleLabel.trim()}`);
    if (opts.dept?.trim()) detailLines.push(`• Department: ${opts.dept.trim()}`);
    if (opts.doj?.trim()) detailLines.push(`• Expected Joining Date: ${opts.doj.trim()}`);
    if (opts.comp?.trim()) {
      detailLines.push(`• ${isIntern ? "Stipend / Terms" : "Compensation"}: ${opts.comp.trim()}`);
    }

    const summaryBlock =
      detailLines.length > 0 ? `\nKey Highlights from Your Offer Letter:\n${detailLines.join("\n")}\n` : "";

    const openingLine = isIntern
      ? `Congratulations! Following our evaluation and discussions, we are delighted to extend an official Internship Offer to you for the role of ${roleLabel} at INZOVATE TECHNOLOGIES PRIVATE LIMITED.`
      : isExec
      ? `We are pleased and honored to extend an official Offer of Appointment for the leadership role of ${roleLabel} at INZOVATE TECHNOLOGIES PRIVATE LIMITED.`
      : `Congratulations! Following our recent interviews and discussions, we are thrilled to extend an official Offer of Employment to you for the position of ${roleLabel} at INZOVATE TECHNOLOGIES PRIVATE LIMITED.`;

    return {
      subject: nextSubject,
      greetingBody: `Dear ${name},\n\nWarm greetings from INZOVATE TECHNOLOGIES PRIVATE LIMITED!\n\n${openingLine}\n${summaryBlock}\nPlease find your official Offer Letter attached as a PDF document to this email. Kindly review all terms, policies, and onboarding details outlined in the attached document carefully.\n\nTo confirm your acceptance, please reply to this email with a signed copy of the Offer Letter or your formal acceptance confirmation at your earliest convenience. Should you have any questions regarding your role or onboarding schedule, feel free to reach out to us directly.\n\nWe look forward to welcoming you to Inzovate Technologies and building impactful innovations together!\n\nWarm regards,\nHR & Leadership Team\nINZOVATE TECHNOLOGIES PRIVATE LIMITED`,
    };
  };

  const regenerateGreetingFromFields = (overrideType?: OfferType) => {
    const next = buildGreetingText({
      name: candidateName,
      roleLabel: role,
      dept: department,
      collegeName: college,
      doj: joiningDate,
      comp: compensation,
      type: overrideType || offerType,
    });
    setSubject(next.subject);
    setGreetingBody(next.greetingBody);
  };

  const runAnalysis = async (
    nextOfferPdf: File | null,
    nextResumePdf: File | null,
    overrideTemplate?: OfferType
  ) => {
    if (!nextOfferPdf && !nextResumePdf) return;
    setAnalyzing(true);
    setStatusMessage(null);

    try {
      const formData = new FormData();
      if (nextOfferPdf) formData.append("offerPdf", nextOfferPdf);
      if (nextResumePdf) formData.append("resumePdf", nextResumePdf);
      if (overrideTemplate) formData.append("templateType", overrideTemplate);

      const res = await fetch("/api/offer-letters/analyze", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setStatusMessage({
          type: "error",
          text: data.error || "Could not parse the uploaded PDF.",
        });
        return;
      }

      const d = data.draft;
      if (d.toEmail) setToEmail(d.toEmail);
      if (d.candidateName) setCandidateName(d.candidateName);
      if (d.role) setRole(d.role);
      if (d.department) setDepartment(d.department);
      if (d.joiningDate) setJoiningDate(d.joiningDate);
      if (d.compensation) setCompensation(d.compensation);
      if (d.offerType) setOfferType(d.offerType);
      if (d.subject) setSubject(d.subject);
      if (d.greetingBody) setGreetingBody(d.greetingBody);

      if (data.offerAnalysis?.rawTextPreview) {
        setExtractedPreview(data.offerAnalysis.rawTextPreview);
      }
      if (data.resumeAnalysis?.rawTextPreview) {
        setResumeExtractedPreview(data.resumeAnalysis.rawTextPreview);
      }
      if (data.resumeAnalysis?.phone) {
        setResumePhone(data.resumeAnalysis.phone);
      }

      setStatusMessage({
        type: "success",
        text: "PDF analyzed! Candidate details, subject, and formatted greetings have been auto-filled.",
      });
    } catch (err: any) {
      setStatusMessage({
        type: "error",
        text: err.message || "Failed to analyze PDF.",
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleOfferPdfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setOfferPdf(file);
    if (file) {
      runAnalysis(file, resumePdf, offerType === "COLLEGE_RECRUITING" ? "COLLEGE_RECRUITING" : undefined);
    }
  };

  const handleResumePdfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setResumePdf(file);
    if (file) {
      runAnalysis(offerPdf, file, offerType === "COLLEGE_RECRUITING" ? "COLLEGE_RECRUITING" : undefined);
    }
  };

  const handleExtraFilesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      setExtraFiles((prev) => [...prev, ...files]);
    }
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (!file) return;
    setExcelFile(file);
    setParsingExcel(true);
    setBulkResults([]);
    setStatusMessage(null);

    try {
      const fd = new FormData();
      fd.append("excelFile", file);
      const res = await fetch("/api/offer-letters/bulk-send", {
        method: "PUT",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setStatusMessage({ type: "error", text: data.error || "Failed to parse Excel file." });
        return;
      }
      setExcelCandidates(data.candidates || []);
      setSelectedEmails((data.candidates || []).map((c: CollegeCandidate) => c.email));
      if (data.candidates?.[0]) {
        setPreviewCandidate(data.candidates[0]);
      }
      setStatusMessage({
        type: "success",
        text: `Loaded ${data.count} college recruiting candidates from ${file.name}! Ready for individual personalized dispatch.`,
      });
    } catch (err: any) {
      setStatusMessage({ type: "error", text: err.message || "Error parsing Excel sheet." });
    } finally {
      setParsingExcel(false);
    }
  };

  const handleBulkPdfUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      setBulkOfferPdfs(files);
    }
  };

  const handleBulkSend = async () => {
    const selectedList = excelCandidates.filter((c) => selectedEmails.includes(c.email));
    if (selectedList.length === 0) {
      setStatusMessage({ type: "error", text: "Please select at least one candidate from the Excel list." });
      return;
    }
    if (bulkOfferPdfs.length === 0) {
      setStatusMessage({ type: "error", text: "Please upload at least one Offer Letter PDF for the candidates." });
      return;
    }

    setBulkSending(true);
    setStatusMessage(null);
    setBulkResults([]);

    try {
      const fd = new FormData();
      fd.append("candidatesJson", JSON.stringify(selectedList));
      if (ccEmail.trim()) fd.append("cc", ccEmail.trim());
      if (bccEmail.trim()) fd.append("bcc", bccEmail.trim());
      if (replyTo.trim()) fd.append("replyTo", replyTo.trim());
      fd.append("includeLogo", includeLogo ? "true" : "false");
      fd.append("offerType", "COLLEGE_RECRUITING");
      for (const f of bulkOfferPdfs) {
        fd.append("offerPdfs", f);
      }

      const res = await fetch("/api/offer-letters/bulk-send", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setStatusMessage({ type: "error", text: data.error || "Bulk dispatch failed." });
        return;
      }

      setBulkResults(data.results || []);
      setStatusMessage({
        type: data.failedCount === 0 ? "success" : "error",
        text: `Bulk College Dispatch Complete: ${data.sentCount} sent individually, ${data.failedCount} failed.`,
      });
      fetchHistory();
    } catch (err: any) {
      setStatusMessage({ type: "error", text: err.message || "Network error during bulk dispatch." });
    } finally {
      setBulkSending(false);
    }
  };

  const handleContentSearch = async (e?: React.FormEvent, quickPrompt?: string) => {
    if (e) e.preventDefault();
    const q = (quickPrompt ?? searchQuery).trim();
    if (!q) return;
    if (quickPrompt) setSearchQuery(quickPrompt);

    setSearching(true);
    try {
      const res = await fetch("/api/offer-letters/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: q,
          offerText: extractedPreview,
          resumeText: resumeExtractedPreview,
          excelRows: excelCandidates,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSearchResult(data.result);
      }
    } catch {
      // Ignore silent search error
    } finally {
      setSearching(false);
    }
  };

  const addQuickCc = (email: string) => {
    const current = ccEmail
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!current.includes(email)) {
      setCcEmail([...current, email].join(", "));
    }
  };

  const handleSendOfferEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    if (!offerPdf) {
      setStatusMessage({ type: "error", text: "Please upload the Offer Letter PDF before sending." });
      return;
    }
    if (!toEmail.trim()) {
      setStatusMessage({
        type: "error",
        text: "Please enter the candidate's email address (or upload a Resume PDF to auto-detect).",
      });
      return;
    }

    setSending(true);
    try {
      const formData = new FormData();
      formData.append("to", toEmail.trim());
      if (ccEmail.trim()) formData.append("cc", ccEmail.trim());
      if (bccEmail.trim()) formData.append("bcc", bccEmail.trim());
      if (replyTo.trim()) formData.append("replyTo", replyTo.trim());
      formData.append("subject", subject.trim());
      formData.append("greetingBody", greetingBody.trim());
      formData.append("includeLogo", includeLogo ? "true" : "false");
      formData.append("candidateName", candidateName.trim());
      formData.append("role", role.trim());
      formData.append("college", college.trim());
      formData.append("offerType", offerType);
      formData.append("joiningDate", joiningDate.trim());
      formData.append("compensation", compensation.trim());
      formData.append("offerPdf", offerPdf);
      for (const file of extraFiles) {
        formData.append("extraFiles", file);
      }

      const res = await fetch("/api/offer-letters/send", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setStatusMessage({ type: "error", text: data.error || "Failed to send Offer Letter email." });
        return;
      }

      setStatusMessage({
        type: "success",
        text: `Offer Letter successfully emailed to ${data.to.join(", ")}${
          data.cc?.length ? ` (CC: ${data.cc.join(", ")})` : ""
        }!`,
      });
      fetchHistory();
    } catch (err: any) {
      setStatusMessage({ type: "error", text: err.message || "Network error while sending Offer Letter." });
    } finally {
      setSending(false);
    }
  };

  const previewDraftForStudent = previewCandidate
    ? buildGreetingText({
        name: previewCandidate.candidateName,
        roleLabel: previewCandidate.domain,
        collegeName: previewCandidate.college,
        doj: previewCandidate.joiningDate || "Will be intimated by HR / Onboarding Team",
        type: "COLLEGE_RECRUITING",
      })
    : null;

  return (
    <AppLayout>
      <div className="max-w-7xl mx-auto space-y-6 pb-12">
        {/* Top Executive Header */}
        <div className="bg-gradient-to-r from-[#071A38] via-[#0E2954] to-[#1769FF] rounded-2xl p-6 text-white shadow-xl border border-cyan-500/20 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start space-x-4">
            <div className="w-12 h-12 rounded-xl bg-white p-1.5 flex items-center justify-center shadow-lg flex-shrink-0">
              <img src="/logo.png" alt="Inzovate Logo" className="w-full h-full object-contain" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-widest text-cyan-300 bg-cyan-500/15 px-2.5 py-0.5 rounded-full border border-cyan-400/30">
                  Executive &amp; HR Restricted
                </span>
                <span className="text-[11px] font-semibold text-emerald-300 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" /> Founder • Director • HR
                </span>
              </div>
              <h1 className="text-2xl font-extrabold mt-1 tracking-tight">
                Offer Letter Smart Dispatch &amp; Campus Recruiting
              </h1>
              <p className="text-sm text-slate-200 mt-0.5">
                Single Offer PDF / Resume extraction, Bulk College Recruiting Excel dispatch (2-Month WFH
                Training, No Stipend, Signed Return Mandatory), and AI Content Search.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center space-x-2 transition ${
                searchOpen
                  ? "bg-amber-400 text-slate-950 border-amber-300"
                  : "bg-white/10 hover:bg-white/20 border-white/20 text-white"
              }`}
            >
              <Search className="w-4 h-4" />
              <span>AI Content Search</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPageMode("single");
              }}
              className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center space-x-2 transition ${
                pageMode === "single"
                  ? "bg-white text-[#071A38] border-white shadow"
                  : "bg-white/10 hover:bg-white/20 border-white/20 text-white"
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Single Candidate</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPageMode("college_bulk");
                setOfferType("COLLEGE_RECRUITING");
              }}
              className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center space-x-2 transition ${
                pageMode === "college_bulk"
                  ? "bg-cyan-400 text-slate-950 border-cyan-300 shadow"
                  : "bg-white/10 hover:bg-white/20 border-white/20 text-white"
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              <span>College Recruiting (Excel Bulk)</span>
            </button>
          </div>
        </div>

        {/* ChatGPT-Style Content Search & Smart Data Collector */}
        {searchOpen && (
          <div className="bg-white dark:bg-[#0B1C3A] rounded-2xl p-5 border-2 border-amber-400/50 shadow-lg space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Sparkles className="w-5 h-5 text-amber-500" />
                <h2 className="text-base font-bold">
                  AI Content Search &amp; Smart Data Collector
                </h2>
                <span className="text-xs text-slate-500">
                  Search across Offer PDF, Resume PDF &amp; College Excel Sheet
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => handleContentSearch(e)} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Ask anything or search content... e.g. 'stipend and training terms', 'candidate email', 'Anna University'"
                className="flex-1 px-4 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
              <button
                type="submit"
                disabled={searching}
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition"
              >
                {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                <span>Search &amp; Collect</span>
              </button>
            </form>

            <div className="flex flex-wrap gap-2">
              {[
                "Collect all offer details",
                "Check stipend, salary & 2 months training",
                "Find email & contact info",
                "College recruiting approval & signature clause",
              ].map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => handleContentSearch(undefined, prompt)}
                  className="text-xs px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 hover:bg-amber-100 transition"
                >
                  {prompt}
                </button>
              ))}
            </div>

            {searchResult && (
              <div className="bg-slate-50 dark:bg-slate-900/60 rounded-xl p-4 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    {searchResult.summary}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setSavedNotes((prev) => [
                        `${searchQuery}: ${searchResult.collectedFields
                          .map((f) => `${f.label}=${f.value}`)
                          .join(" | ")}`,
                        ...prev,
                      ])
                    }
                    className="text-xs font-bold text-blue-600 hover:underline flex items-center gap-1"
                  >
                    <Bookmark className="w-3.5 h-3.5" /> Save Output
                  </button>
                </div>

                {searchResult.collectedFields.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                    {searchResult.collectedFields.map((f, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                      >
                        <div className="text-[10px] uppercase font-bold text-slate-400">{f.label}</div>
                        <div className="font-bold text-slate-800 dark:text-slate-100 mt-0.5">{f.value}</div>
                      </div>
                    ))}
                  </div>
                )}

                {searchResult.matchingSnippets.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold uppercase text-slate-400">
                      Collected Content Snippets
                    </div>
                    <div className="max-h-36 overflow-y-auto space-y-1 text-xs font-mono text-slate-700 dark:text-slate-300">
                      {searchResult.matchingSnippets.map((s, idx) => (
                        <div key={idx} className="px-2.5 py-1 rounded bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700">
                          {s}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {searchResult.suggestedGreetingSnippet && (
                  <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 flex items-start justify-between gap-3">
                    <pre className="text-xs whitespace-pre-wrap text-blue-900 dark:text-blue-200 font-sans">
                      {searchResult.suggestedGreetingSnippet}
                    </pre>
                    <button
                      type="button"
                      onClick={() =>
                        setGreetingBody((prev) => `${prev}\n\n${searchResult.suggestedGreetingSnippet}`)
                      }
                      className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold flex-shrink-0"
                    >
                      Insert into Email
                    </button>
                  </div>
                )}
              </div>
            )}

            {savedNotes.length > 0 && (
              <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
                <div className="text-xs font-bold text-slate-500 mb-1.5">Saved Collected Outputs</div>
                <div className="space-y-1">
                  {savedNotes.map((note, idx) => (
                    <div
                      key={idx}
                      className="text-xs bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 px-3 py-1.5 rounded-lg flex justify-between items-center"
                    >
                      <span>{note}</span>
                      <button
                        type="button"
                        onClick={() => setSavedNotes((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-slate-400 hover:text-red-500"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Status Alert */}
        {statusMessage && (
          <div
            className={`rounded-xl p-4 border flex items-start space-x-3 shadow-sm ${
              statusMessage.type === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200"
                : "bg-red-50 border-red-200 text-red-900 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200"
            }`}
          >
            {statusMessage.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            )}
            <div className="text-sm font-medium flex-1">{statusMessage.text}</div>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="opacity-60 hover:opacity-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {pageMode === "college_bulk" ? (
          /* ================= COLLEGE RECRUITING BULK EXCEL MODE ================= */
          <div className="space-y-6">
            {/* Mandatory Program Policy Banner */}
            <div className="bg-gradient-to-r from-indigo-50 to-cyan-50 dark:from-indigo-950/40 dark:to-cyan-950/30 border border-indigo-200 dark:border-indigo-800 rounded-2xl p-5">
              <div className="flex items-center space-x-2 text-indigo-800 dark:text-indigo-300 font-bold text-sm mb-2">
                <GraduationCap className="w-5 h-5" />
                <span>College Recruiting Mandatory Terms (Auto-included in Every Individual Email)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs text-slate-700 dark:text-slate-200">
                <div className="bg-white/80 dark:bg-slate-900/60 px-3 py-2 rounded-lg border border-indigo-100 dark:border-indigo-900">
                  <strong>1. 2-Month Training:</strong> Mandatory 2 months training before full-time role.
                </div>
                <div className="bg-white/80 dark:bg-slate-900/60 px-3 py-2 rounded-lg border border-indigo-100 dark:border-indigo-900">
                  <strong>2. Unpaid Policy:</strong> Strictly NO stipend &amp; NO salary during training.
                </div>
                <div className="bg-white/80 dark:bg-slate-900/60 px-3 py-2 rounded-lg border border-indigo-100 dark:border-indigo-900">
                  <strong>3. Work Mode:</strong> Work From Home (Remote) for all campus hires.
                </div>
                <div className="bg-white/80 dark:bg-slate-900/60 px-3 py-2 rounded-lg border border-indigo-100 dark:border-indigo-900">
                  <strong>4. Conversion:</strong> Full-Time Employee conversion based on performance.
                </div>
                <div className="bg-white/80 dark:bg-slate-900/60 px-3 py-2 rounded-lg border border-indigo-100 dark:border-indigo-900">
                  <strong>5. Date of Joining:</strong> Will be intimated by our HR / Onboarding Team.
                </div>
                <div className="bg-white/80 dark:bg-slate-900/60 px-3 py-2 rounded-lg border border-indigo-100 dark:border-indigo-900">
                  <strong>6. Approval Rule:</strong> Signed return email mandatory for offer approval.
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Excel + PDFs + CC */}
              <div className="lg:col-span-5 space-y-5">
                <div className="bg-white dark:bg-[#0B1C3A] rounded-2xl p-5 border border-slate-200 dark:border-slate-700/70 shadow-sm space-y-4">
                  <h2 className="text-base font-bold flex items-center space-x-2">
                    <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                    <span>1. Upload College Candidates Excel Sheet *</span>
                  </h2>
                  <p className="text-xs text-slate-500">
                    Excel columns supported: <strong>Name</strong>, <strong>Email</strong>,{" "}
                    <strong>College</strong>, <strong>Domain</strong> (and optional Joining Date).
                  </p>

                  <label className="block border-2 border-dashed border-emerald-300 dark:border-emerald-700 hover:border-emerald-500 rounded-xl p-5 text-center cursor-pointer bg-emerald-50/40 dark:bg-emerald-950/20 transition">
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      onChange={handleExcelUpload}
                      className="hidden"
                    />
                    {parsingExcel ? (
                      <Loader2 className="w-8 h-8 text-emerald-600 mx-auto animate-spin mb-2" />
                    ) : (
                      <FileSpreadsheet className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
                    )}
                    <p className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                      {excelFile ? excelFile.name : "Click to Upload Excel (.xlsx / .xls / .csv)"}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {excelCandidates.length > 0
                        ? `${excelCandidates.length} candidates parsed & ready`
                        : "Auto-analyzes every student row for individual emails"}
                    </p>
                  </label>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    <h3 className="text-sm font-bold flex items-center space-x-2 mb-2">
                      <FileText className="w-4 h-4 text-blue-600" />
                      <span>2. Upload Offer Letter PDF(s) *</span>
                    </h3>
                    <p className="text-[11px] text-slate-500 mb-2">
                      Upload 1 shared Offer Letter PDF for all students, OR upload multiple PDFs named with
                      student names/emails for automatic matching.
                    </p>
                    <label className="block border border-dashed border-blue-300 dark:border-blue-700 rounded-xl p-4 text-center cursor-pointer bg-blue-50/30 dark:bg-blue-950/20">
                      <input
                        type="file"
                        multiple
                        accept=".pdf,application/pdf"
                        onChange={handleBulkPdfUpload}
                        className="hidden"
                      />
                      <Upload className="w-6 h-6 text-blue-600 mx-auto mb-1" />
                      <span className="text-xs font-bold text-blue-700 dark:text-blue-300">
                        {bulkOfferPdfs.length > 0
                          ? `${bulkOfferPdfs.length} Offer PDF(s) attached`
                          : "Select 1 or Multiple Offer Letter PDFs"}
                      </span>
                    </label>
                  </div>

                  {/* CC / BCC / Logo */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                        CC (Applied to all emails)
                      </label>
                      <input
                        type="text"
                        value={ccEmail}
                        onChange={(e) => setCcEmail(e.target.value)}
                        placeholder="founder@inzovate-technologies.com, md@inzovate-technologies.com"
                        className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50"
                      />
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {[
                          { label: "+ Founder", email: "founder@inzovate-technologies.com" },
                          { label: "+ Director (MD)", email: "md@inzovate-technologies.com" },
                          { label: "+ HR", email: "hr@inzovate-technologies.com" },
                        ].map((item) => (
                          <button
                            key={item.email}
                            type="button"
                            onClick={() => addQuickCc(item.email)}
                            className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200"
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="flex items-center space-x-2 text-xs font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeLogo}
                        onChange={(e) => setIncludeLogo(e.target.checked)}
                        className="rounded border-slate-300 text-blue-600"
                      />
                      <span>Embed Inzovate Company Logo in Every Email</span>
                    </label>

                    <button
                      type="button"
                      onClick={handleBulkSend}
                      disabled={bulkSending || excelCandidates.length === 0 || bulkOfferPdfs.length === 0}
                      className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 text-white font-bold text-sm shadow-lg flex items-center justify-center space-x-2 transition"
                    >
                      {bulkSending ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Sending {selectedEmails.length} Individual Emails...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          <span>Send Individual Emails to {selectedEmails.length} Candidates</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Right: Candidate Table + Individual Preview */}
              <div className="lg:col-span-7 space-y-5">
                <div className="bg-white dark:bg-[#0B1C3A] rounded-2xl border border-slate-200 dark:border-slate-700/70 shadow-sm overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <Users className="w-4 h-4 text-blue-600" />
                      <span className="text-sm font-bold">
                        Parsed College Candidates ({excelCandidates.length})
                      </span>
                    </div>
                    {excelCandidates.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedEmails(
                            selectedEmails.length === excelCandidates.length
                              ? []
                              : excelCandidates.map((c) => c.email)
                          )
                        }
                        className="text-xs font-semibold text-blue-600 hover:underline"
                      >
                        {selectedEmails.length === excelCandidates.length ? "Deselect All" : "Select All"}
                      </button>
                    )}
                  </div>

                  {excelCandidates.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      Upload an Excel sheet on the left to preview each student and send separate
                      personalized Campus Offer emails.
                    </div>
                  ) : (
                    <div className="max-h-72 overflow-y-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 dark:bg-slate-900/50 text-slate-500 uppercase sticky top-0">
                          <tr>
                            <th className="px-4 py-2.5">Select</th>
                            <th className="px-4 py-2.5">Candidate &amp; Email</th>
                            <th className="px-4 py-2.5">College</th>
                            <th className="px-4 py-2.5">Domain</th>
                            <th className="px-4 py-2.5">Preview</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {excelCandidates.map((c) => {
                            const checked = selectedEmails.includes(c.email);
                            return (
                              <tr key={c.email} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                <td className="px-4 py-2.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSelectedEmails((prev) =>
                                        checked ? prev.filter((e) => e !== c.email) : [...prev, c.email]
                                      )
                                    }
                                    className="text-blue-600"
                                  >
                                    {checked ? (
                                      <CheckSquare className="w-4 h-4" />
                                    ) : (
                                      <Square className="w-4 h-4 text-slate-400" />
                                    )}
                                  </button>
                                </td>
                                <td className="px-4 py-2.5">
                                  <div className="font-bold text-slate-900 dark:text-white">
                                    {c.candidateName}
                                  </div>
                                  <div className="text-slate-500">{c.email}</div>
                                </td>
                                <td className="px-4 py-2.5">{c.college}</td>
                                <td className="px-4 py-2.5 font-semibold text-blue-600">{c.domain}</td>
                                <td className="px-4 py-2.5">
                                  <button
                                    type="button"
                                    onClick={() => setPreviewCandidate(c)}
                                    className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-semibold hover:bg-blue-100"
                                  >
                                    View Email
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Live Individual Student Preview */}
                {previewCandidate && previewDraftForStudent && (
                  <div className="bg-white dark:bg-[#0B1C3A] rounded-2xl border border-slate-200 dark:border-slate-700/70 shadow-sm overflow-hidden">
                    <div className="px-5 py-3 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs">
                      <span className="font-bold">
                        Individual Email Preview for: {previewCandidate.candidateName} (
                        {previewCandidate.college})
                      </span>
                      <span className="text-emerald-600 font-bold">2 Months WFH • No Stipend</span>
                    </div>
                    <div className="p-5 text-xs space-y-2 max-h-80 overflow-y-auto">
                      <div className="font-bold text-slate-800 dark:text-slate-100">
                        Subject: {previewDraftForStudent.subject}
                      </div>
                      <pre className="whitespace-pre-wrap font-sans text-slate-700 dark:text-slate-300 leading-relaxed">
                        {previewDraftForStudent.greetingBody}
                      </pre>
                    </div>
                  </div>
                )}

                {/* Bulk Delivery Report */}
                {bulkResults.length > 0 && (
                  <div className="bg-white dark:bg-[#0B1C3A] rounded-2xl p-4 border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="text-sm font-bold">Bulk Dispatch Delivery Status</div>
                    <div className="max-h-48 overflow-y-auto space-y-1.5 text-xs">
                      {bulkResults.map((r, idx) => (
                        <div
                          key={idx}
                          className={`px-3 py-2 rounded-lg flex items-center justify-between ${
                            r.status === "SENT"
                              ? "bg-emerald-50 text-emerald-900"
                              : "bg-red-50 text-red-900"
                          }`}
                        >
                          <span>
                            <strong>{r.candidateName}</strong> ({r.email}) — {r.college} [{r.domain}]
                          </span>
                          <span className="font-bold">
                            {r.status === "SENT" ? "SENT ✅" : `FAILED ❌ (${r.error})`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* ================= SINGLE CANDIDATE DISPATCH MODE ================= */
          <form onSubmit={handleSendOfferEmail} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* LEFT COLUMN: PDF Uploads & Smart Extraction */}
            <div className="lg:col-span-5 space-y-5">
              <div className="bg-white dark:bg-[#0B1C3A] rounded-2xl p-5 border border-slate-200 dark:border-slate-700/70 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold flex items-center space-x-2">
                    <FileText className="w-5 h-5 text-blue-600" />
                    <span>1. Upload Offer Letter PDF *</span>
                  </h2>
                  {analyzing && (
                    <span className="text-xs font-semibold text-blue-600 flex items-center gap-1">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Analyzing PDF...
                    </span>
                  )}
                </div>

                <label className="block border-2 border-dashed border-blue-300 dark:border-blue-700/70 hover:border-blue-500 rounded-xl p-5 text-center cursor-pointer bg-blue-50/40 dark:bg-blue-950/20 transition">
                  <input
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={handleOfferPdfChange}
                    className="hidden"
                  />
                  <Upload className="w-8 h-8 text-blue-600 mx-auto mb-2" />
                  {offerPdf ? (
                    <div>
                      <p className="text-sm font-bold text-blue-700 dark:text-blue-300">{offerPdf.name}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {(offerPdf.size / 1024).toFixed(1)} KB • Click to replace
                      </p>
                    </div>
                  ) : (
                    <div>
                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                        Click to upload Offer Letter PDF
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        PDF content will be read automatically to draft the greeting email
                      </p>
                    </div>
                  )}
                </label>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-bold flex items-center space-x-2">
                      <UserCheck className="w-4 h-4 text-emerald-600" />
                      <span>2. Upload Resume PDF (Optional)</span>
                    </span>
                    <span className="text-[11px] text-slate-400">Auto-detects email</span>
                  </div>
                  <label className="flex items-center justify-between border border-dashed border-emerald-300 dark:border-emerald-800 hover:border-emerald-500 rounded-xl px-4 py-3 cursor-pointer bg-emerald-50/30 dark:bg-emerald-950/10 transition">
                    <input
                      type="file"
                      accept=".pdf,.txt,application/pdf,text/plain"
                      onChange={handleResumePdfChange}
                      className="hidden"
                    />
                    <div className="flex items-center space-x-3 truncate">
                      <Upload className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                      <span className="text-xs font-semibold truncate">
                        {resumePdf
                          ? `${resumePdf.name} (${(resumePdf.size / 1024).toFixed(1)} KB)`
                          : "Upload Candidate Resume to auto-fill Email ID"}
                      </span>
                    </div>
                    {resumePdf && <span className="text-[11px] font-bold text-emerald-600 ml-2">Parsed</span>}
                  </label>
                  {resumePhone && (
                    <p className="text-xs text-slate-500 mt-1.5">
                      Detected Phone from Resume: <span className="font-semibold">{resumePhone}</span>
                    </p>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <Paperclip className="w-3.5 h-3.5" /> Extra Attachments (Optional)
                    </span>
                    <label className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer flex items-center gap-1">
                      <Plus className="w-3.5 h-3.5" /> Add File
                      <input type="file" multiple onChange={handleExtraFilesChange} className="hidden" />
                    </label>
                  </div>
                  {extraFiles.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {extraFiles.map((f, idx) => (
                        <span
                          key={`${f.name}-${idx}`}
                          className="inline-flex items-center gap-1.5 text-xs bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg"
                        >
                          <span className="truncate max-w-[160px]">{f.name}</span>
                          <button
                            type="button"
                            onClick={() => setExtraFiles((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-slate-400 hover:text-red-500"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Extracted Offer Details (Editable) */}
              <div className="bg-white dark:bg-[#0B1C3A] rounded-2xl p-5 border border-slate-200 dark:border-slate-700/70 shadow-sm space-y-3.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold flex items-center space-x-2">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span>Extracted Offer Highlights</span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => regenerateGreetingFromFields()}
                    className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Refresh Greeting
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                      Candidate Name
                    </label>
                    <input
                      type="text"
                      value={candidateName}
                      onChange={(e) => setCandidateName(e.target.value)}
                      placeholder="e.g. Arjun Kumar"
                      className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                      Offer Type
                    </label>
                    <select
                      value={offerType}
                      onChange={(e) => {
                        const nextType = e.target.value as OfferType;
                        setOfferType(nextType);
                        regenerateGreetingFromFields(nextType);
                      }}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="FULL_TIME">Full-Time Offer</option>
                      <option value="COLLEGE_RECRUITING">
                        College Recruiting (2-Mo WFH • No Stipend)
                      </option>
                      <option value="INTERNSHIP">Internship Offer</option>
                      <option value="EXECUTIVE">Executive / Director Offer</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                      {offerType === "COLLEGE_RECRUITING" ? "Domain / Role" : "Role / Designation"}
                    </label>
                    <input
                      type="text"
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      placeholder="e.g. Full Stack Developer"
                      className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  {offerType === "COLLEGE_RECRUITING" ? (
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                        College / Institution
                      </label>
                      <input
                        type="text"
                        value={college}
                        onChange={(e) => setCollege(e.target.value)}
                        placeholder="e.g. Anna University"
                        className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                        Department
                      </label>
                      <input
                        type="text"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        placeholder="e.g. Engineering"
                        className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                      Joining Date
                    </label>
                    <input
                      type="text"
                      value={joiningDate}
                      onChange={(e) => setJoiningDate(e.target.value)}
                      placeholder={
                        offerType === "COLLEGE_RECRUITING"
                          ? "Intimated by HR Team"
                          : "e.g. 15 Dec 2026"
                      }
                      className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                      CTC / Stipend
                    </label>
                    <input
                      type="text"
                      value={offerType === "COLLEGE_RECRUITING" ? "No Stipend & No Salary (2-Mo Training)" : compensation}
                      disabled={offerType === "COLLEGE_RECRUITING"}
                      onChange={(e) => setCompensation(e.target.value)}
                      placeholder="e.g. ₹6,00,000 LPA"
                      className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 disabled:opacity-70 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                {extractedPreview && (
                  <details className="pt-2">
                    <summary className="text-xs font-semibold text-slate-500 cursor-pointer hover:text-blue-600">
                      View Extracted Offer PDF Text
                    </summary>
                    <pre className="mt-2 p-3 rounded-xl bg-slate-100 dark:bg-slate-900 text-[11px] text-slate-700 dark:text-slate-300 max-h-40 overflow-y-auto whitespace-pre-wrap font-mono">
                      {extractedPreview}
                    </pre>
                  </details>
                )}
              </div>
            </div>

            {/* RIGHT COLUMN: Email Composer & Live Branded Preview */}
            <div className="lg:col-span-7 space-y-5">
              <div className="bg-white dark:bg-[#0B1C3A] rounded-2xl border border-slate-200 dark:border-slate-700/70 shadow-sm overflow-hidden">
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-700/70 bg-slate-50/70 dark:bg-slate-900/40">
                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab("compose")}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                        activeTab === "compose"
                          ? "bg-blue-600 text-white shadow-sm"
                          : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800"
                      }`}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Compose Email</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("preview")}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                        activeTab === "preview"
                          ? "bg-blue-600 text-white shadow-sm"
                          : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800"
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Live Branded Preview</span>
                    </button>
                  </div>

                  <label className="flex items-center space-x-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeLogo}
                      onChange={(e) => setIncludeLogo(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Embed Company Logo</span>
                  </label>
                </div>

                {activeTab === "compose" ? (
                  <div className="p-5 space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-bold uppercase text-slate-500">
                          To (Candidate Email) *
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowAdvancedRecipients((v) => !v)}
                          className="text-xs font-semibold text-blue-600 hover:underline"
                        >
                          {showAdvancedRecipients ? "Hide BCC / Reply-To" : "+ BCC / Reply-To"}
                        </button>
                      </div>
                      <input
                        type="text"
                        required
                        value={toEmail}
                        onChange={(e) => setToEmail(e.target.value)}
                        placeholder="candidate@gmail.com (auto-filled from Resume or type manually)"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                        CC (Comma-separated)
                      </label>
                      <input
                        type="text"
                        value={ccEmail}
                        onChange={(e) => setCcEmail(e.target.value)}
                        placeholder="e.g. founder@inzovate-technologies.com, md@inzovate-technologies.com"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        <span className="text-[11px] text-slate-400 mr-1">Quick CC:</span>
                        {[
                          { label: "+ Founder", email: "founder@inzovate-technologies.com" },
                          { label: "+ Director (MD)", email: "md@inzovate-technologies.com" },
                          { label: "+ HR", email: "hr@inzovate-technologies.com" },
                        ].map((item) => (
                          <button
                            key={item.email}
                            type="button"
                            onClick={() => addQuickCc(item.email)}
                            className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800 transition"
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {showAdvancedRecipients && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        <div>
                          <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                            BCC (Optional)
                          </label>
                          <input
                            type="text"
                            value={bccEmail}
                            onChange={(e) => setBccEmail(e.target.value)}
                            placeholder="bcc@inzovate-technologies.com"
                            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                            Reply-To (Optional)
                          </label>
                          <input
                            type="email"
                            value={replyTo}
                            onChange={(e) => setReplyTo(e.target.value)}
                            placeholder="hr@inzovate-technologies.com"
                            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                        Email Subject *
                      </label>
                      <input
                        type="text"
                        required
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-bold uppercase text-slate-500">
                          Formatted Greeting &amp; Email Content *
                        </label>
                        <span className="text-[11px] text-slate-400">
                          Auto-generated from PDF • Fully editable
                        </span>
                      </div>
                      <textarea
                        required
                        rows={12}
                        value={greetingBody}
                        onChange={(e) => setGreetingBody(e.target.value)}
                        className="w-full px-3.5 py-3 text-sm leading-relaxed rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>

                    <div className="pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-slate-100 dark:border-slate-800">
                      <div className="text-xs text-slate-500 flex items-center gap-2">
                        <Paperclip className="w-4 h-4 text-blue-600" />
                        <span>
                          {offerPdf
                            ? `Ready to attach: ${offerPdf.name}${
                                extraFiles.length > 0 ? ` + ${extraFiles.length} more` : ""
                              }`
                            : "Upload Offer Letter PDF on the left to attach"}
                        </span>
                      </div>

                      <button
                        type="submit"
                        disabled={sending || !offerPdf}
                        className="px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-sm shadow-lg shadow-blue-600/25 flex items-center justify-center space-x-2 transition"
                      >
                        {sending ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Sending Offer Letter...</span>
                          </>
                        ) : (
                          <>
                            <Send className="w-4 h-4" />
                            <span>Send Offer Letter Email</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ) : (
                  /* LIVE BRANDED PREVIEW */
                  <div className="p-6 bg-slate-100 dark:bg-slate-900/80">
                    <div className="max-w-xl mx-auto bg-white rounded-xl overflow-hidden border border-slate-200 shadow-md text-slate-800">
                      <div className="bg-gradient-to-r from-[#071A38] via-[#0F2D5C] to-[#1769FF] p-5 text-white flex items-center space-x-4">
                        {includeLogo && (
                          <div className="w-14 h-14 bg-white rounded-xl p-1.5 flex-shrink-0 shadow">
                            <img
                              src="/logo.png"
                              alt="Inzovate Logo"
                              className="w-full h-full object-contain"
                            />
                          </div>
                        )}
                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-widest text-cyan-300">
                            Official Offer Dispatch
                          </div>
                          <div className="text-base font-extrabold">
                            INZOVATE TECHNOLOGIES PRIVATE LIMITED
                          </div>
                          <div className="text-[11px] text-slate-200">
                            “Code the Future with Inzovate.” • Chennai, Tamil Nadu
                          </div>
                        </div>
                      </div>

                      <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 text-xs text-slate-600 space-y-0.5">
                        <div>
                          <strong>To:</strong> {toEmail || "candidate@email.com"}
                        </div>
                        {ccEmail && (
                          <div>
                            <strong>CC:</strong> {ccEmail}
                          </div>
                        )}
                        <div>
                          <strong>Subject:</strong> {subject}
                        </div>
                      </div>

                      <div className="p-6 space-y-3 text-sm leading-relaxed">
                        {greetingBody
                          .split(/\n{2,}/)
                          .filter((b) => b.trim())
                          .map((block, idx) => (
                            <p key={idx} className="whitespace-pre-line text-slate-700">
                              {block}
                            </p>
                          ))}

                        {(offerType === "COLLEGE_RECRUITING" || role || joiningDate || compensation) && (
                          <div className="my-4 bg-slate-50 border border-slate-200 border-l-4 border-l-blue-600 rounded-lg p-3.5">
                            <div className="text-[10px] font-extrabold uppercase tracking-wider text-blue-600 mb-2">
                              Offer Overview
                            </div>
                            <div className="space-y-1 text-xs">
                              {role && (
                                <div className="flex justify-between">
                                  <span className="text-slate-500 font-semibold">Position</span>
                                  <span className="font-bold text-slate-900">{role}</span>
                                </div>
                              )}
                              {college && (
                                <div className="flex justify-between">
                                  <span className="text-slate-500 font-semibold">College</span>
                                  <span className="font-bold text-slate-900">{college}</span>
                                </div>
                              )}
                              {offerType === "COLLEGE_RECRUITING" && (
                                <>
                                  <div className="flex justify-between">
                                    <span className="text-slate-500 font-semibold">Training &amp; Mode</span>
                                    <span className="font-bold text-slate-900">
                                      2 Months Training • Work From Home
                                    </span>
                                  </div>
                                  <div className="flex justify-between">
                                    <span className="text-slate-500 font-semibold">Stipend / Salary</span>
                                    <span className="font-bold text-red-600">
                                      No Stipend &amp; No Salary during training
                                    </span>
                                  </div>
                                </>
                              )}
                              {joiningDate && (
                                <div className="flex justify-between">
                                  <span className="text-slate-500 font-semibold">Joining Date</span>
                                  <span className="font-bold text-slate-900">{joiningDate}</span>
                                </div>
                              )}
                              {offerType !== "COLLEGE_RECRUITING" && compensation && (
                                <div className="flex justify-between">
                                  <span className="text-slate-500 font-semibold">Compensation</span>
                                  <span className="font-bold text-emerald-600">{compensation}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {offerPdf && (
                          <div className="mt-4 p-3 rounded-lg bg-blue-50 border border-dashed border-blue-300 text-xs text-blue-800 font-semibold">
                            📎 Attached Document: {offerPdf.name}
                          </div>
                        )}
                      </div>

                      <div className="bg-slate-50 border-t border-slate-200 px-5 py-3 text-center text-[11px] text-slate-500">
                        INZOVATE TECHNOLOGIES PRIVATE LIMITED • hr@inzovate-technologies.com
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </form>
        )}

        {/* Recent Dispatches Audit Table */}
        <div className="bg-white dark:bg-[#0B1C3A] rounded-2xl border border-slate-200 dark:border-slate-700/70 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700/70 flex items-center justify-between">
            <h2 className="text-base font-bold flex items-center space-x-2">
              <Clock className="w-4 h-4 text-blue-600" />
              <span>Recent Offer Letter Dispatches</span>
            </h2>
            <button
              type="button"
              onClick={fetchHistory}
              className="text-xs font-semibold text-blue-600 hover:underline flex items-center gap-1"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>

          {loadingHistory ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading dispatch history...</div>
          ) : history.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No offer letters dispatched yet. Upload an Offer Letter PDF or College Excel sheet above!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-900/50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Candidate / To</th>
                    <th className="px-5 py-3">Role / College</th>
                    <th className="px-5 py-3">PDF Document</th>
                    <th className="px-5 py-3">CC</th>
                    <th className="px-5 py-3">Sent By</th>
                    <th className="px-5 py-3">Date &amp; Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {history.map((item) => {
                    let parsed: any = {};
                    try {
                      parsed = JSON.parse(item.details);
                    } catch {
                      parsed = {};
                    }
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3">
                          <div className="font-bold text-slate-900 dark:text-white">
                            {parsed.candidateName || "Candidate"}
                          </div>
                          <div className="text-xs text-slate-500">{parsed.to}</div>
                        </td>
                        <td className="px-5 py-3 text-xs">
                          <div className="font-semibold">{parsed.role || "-"}</div>
                          {parsed.college && (
                            <div className="text-[11px] text-slate-500">{parsed.college}</div>
                          )}
                        </td>
                        <td className="px-5 py-3 text-xs text-blue-600 font-medium">
                          {parsed.fileName || "Offer-Letter.pdf"}
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-500">{parsed.cc || "—"}</td>
                        <td className="px-5 py-3 text-xs">
                          <span className="font-semibold">{parsed.sentBy || item.userEmail}</span>
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-500">
                          {new Date(item.timestamp).toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
}
