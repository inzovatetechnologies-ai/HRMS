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
  Building2,
  Loader2,
  Plus,
} from "lucide-react";

type OfferType = "FULL_TIME" | "INTERNSHIP" | "EXECUTIVE";

interface DispatchLog {
  id: string;
  userEmail: string;
  details: string;
  timestamp: string;
}

export default function OfferLettersPage() {
  const [offerPdf, setOfferPdf] = useState<File | null>(null);
  const [resumePdf, setResumePdf] = useState<File | null>(null);
  const [extraFiles, setExtraFiles] = useState<File[]>([]);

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
  const [resumePhone, setResumePhone] = useState("");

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
      runAnalysis(file, resumePdf);
    }
  };

  const handleResumePdfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setResumePdf(file);
    if (file) {
      runAnalysis(offerPdf, file);
    }
  };

  const handleExtraFilesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      setExtraFiles((prev) => [...prev, ...files]);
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

  const regenerateGreetingFromFields = () => {
    const name = candidateName.trim() || "Candidate";
    const roleLabel = role.trim() || (offerType === "INTERNSHIP" ? "Intern" : "Team Member");
    const isIntern = offerType === "INTERNSHIP";
    const isExec = offerType === "EXECUTIVE";

    const nextSubject = isIntern
      ? `Official Internship Offer Letter – ${roleLabel} | INZOVATE TECHNOLOGIES PRIVATE LIMITED`
      : `Official Offer of Employment – ${roleLabel} | INZOVATE TECHNOLOGIES PRIVATE LIMITED`;

    const detailLines: string[] = [];
    if (role.trim()) detailLines.push(`• Position / Role: ${role.trim()}`);
    if (department.trim()) detailLines.push(`• Department: ${department.trim()}`);
    if (joiningDate.trim()) detailLines.push(`• Expected Joining Date: ${joiningDate.trim()}`);
    if (compensation.trim()) {
      detailLines.push(`• ${isIntern ? "Stipend / Terms" : "Compensation"}: ${compensation.trim()}`);
    }

    const summaryBlock =
      detailLines.length > 0
        ? `\nKey Highlights from Your Offer Letter:\n${detailLines.join("\n")}\n`
        : "";

    const openingLine = isIntern
      ? `Congratulations! Following our evaluation and discussions, we are delighted to extend an official Internship Offer to you for the role of ${roleLabel} at INZOVATE TECHNOLOGIES PRIVATE LIMITED.`
      : isExec
      ? `We are pleased and honored to extend an official Offer of Appointment for the leadership role of ${roleLabel} at INZOVATE TECHNOLOGIES PRIVATE LIMITED.`
      : `Congratulations! Following our recent interviews and discussions, we are thrilled to extend an official Offer of Employment to you for the position of ${roleLabel} at INZOVATE TECHNOLOGIES PRIVATE LIMITED.`;

    setSubject(nextSubject);
    setGreetingBody(
      `Dear ${name},\n\nWarm greetings from INZOVATE TECHNOLOGIES PRIVATE LIMITED!\n\n${openingLine}\n${summaryBlock}\nPlease find your official Offer Letter attached as a PDF document to this email. Kindly review all terms, policies, and onboarding details outlined in the attached document carefully.\n\nTo confirm your acceptance, please reply to this email with a signed copy of the Offer Letter or your formal acceptance confirmation at your earliest convenience. Should you have any questions regarding your role or onboarding schedule, feel free to reach out to us directly.\n\nWe look forward to welcoming you to Inzovate Technologies and building impactful innovations together!\n\nWarm regards,\nHR & Leadership Team\nINZOVATE TECHNOLOGIES PRIVATE LIMITED`
    );
  };

  const handleSendOfferEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    if (!offerPdf) {
      setStatusMessage({
        type: "error",
        text: "Please upload the Offer Letter PDF before sending.",
      });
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
        setStatusMessage({
          type: "error",
          text: data.error || "Failed to send Offer Letter email.",
        });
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
      setStatusMessage({
        type: "error",
        text: err.message || "Network error while sending Offer Letter.",
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <AppLayout>
      <div className="max-w-7xl mx-auto space-y-6 pb-12">
        {/* Top Executive Header */}
        <div className="bg-gradient-to-r from-[#071A38] via-[#0E2954] to-[#1769FF] rounded-2xl p-6 text-white shadow-xl border border-cyan-500/20 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start space-x-4">
            <div className="w-12 h-12 rounded-xl bg-white p-1.5 flex items-center justify-center shadow-lg flex-shrink-0">
              <img src="/logo.png" alt="Inzovate Logo" className="w-full h-full object-contain" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="text-[11px] font-bold uppercase tracking-widest text-cyan-300 bg-cyan-500/15 px-2.5 py-0.5 rounded-full border border-cyan-400/30">
                  Executive & HR Restricted
                </span>
                <span className="text-[11px] font-semibold text-emerald-300 flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" /> Founder • Director • HR
                </span>
              </div>
              <h1 className="text-2xl font-extrabold mt-1 tracking-tight">
                Offer Letter Smart Dispatch
              </h1>
              <p className="text-sm text-slate-200 mt-0.5">
                Upload your Offer Letter PDF &amp; optional Resume PDF — auto-extract candidate email,
                generate formatted greetings with the Inzovate logo, and dispatch with CC/BCC.
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setActiveTab(activeTab === "compose" ? "preview" : "compose")}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-sm font-semibold flex items-center space-x-2 transition"
            >
              {activeTab === "compose" ? (
                <>
                  <Eye className="w-4 h-4 text-cyan-300" />
                  <span>Preview Email</span>
                </>
              ) : (
                <>
                  <Edit3 className="w-4 h-4 text-cyan-300" />
                  <span>Back to Editor</span>
                </>
              )}
            </button>
          </div>
        </div>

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

        {/* Main 2-Column Workspace */}
        <form onSubmit={handleSendOfferEmail} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* LEFT COLUMN: PDF Uploads & Smart Extraction */}
          <div className="lg:col-span-5 space-y-5">
            {/* 1. Offer Letter PDF Upload */}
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
                    <p className="text-sm font-bold text-blue-700 dark:text-blue-300">
                      {offerPdf.name}
                    </p>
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

              {/* 2. Optional Resume PDF Upload */}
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
                  {resumePdf && (
                    <span className="text-[11px] font-bold text-emerald-600 ml-2">Parsed</span>
                  )}
                </label>
                {resumePhone && (
                  <p className="text-xs text-slate-500 mt-1.5">
                    Detected Phone from Resume: <span className="font-semibold">{resumePhone}</span>
                  </p>
                )}
              </div>

              {/* 3. Extra Supporting Attachments */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5" /> Extra Attachments (Optional)
                  </span>
                  <label className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5" /> Add File
                    <input
                      type="file"
                      multiple
                      onChange={handleExtraFilesChange}
                      className="hidden"
                    />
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
                          onClick={() =>
                            setExtraFiles((prev) => prev.filter((_, i) => i !== idx))
                          }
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
                  onClick={regenerateGreetingFromFields}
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
                    onChange={(e) => setOfferType(e.target.value as OfferType)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="FULL_TIME">Full-Time Offer</option>
                    <option value="INTERNSHIP">Internship Offer</option>
                    <option value="EXECUTIVE">Executive / Director Offer</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                    Role / Designation
                  </label>
                  <input
                    type="text"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="e.g. Software Engineer"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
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
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                    Joining Date
                  </label>
                  <input
                    type="text"
                    value={joiningDate}
                    onChange={(e) => setJoiningDate(e.target.value)}
                    placeholder="e.g. 15 Dec 2026"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                    CTC / Stipend
                  </label>
                  <input
                    type="text"
                    value={compensation}
                    onChange={(e) => setCompensation(e.target.value)}
                    placeholder="e.g. ₹6,00,000 LPA"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 focus:outline-none focus:ring-2 focus:ring-blue-500"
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
              {/* Tabs */}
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
                  {/* To Email */}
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

                  {/* CC Field + Quick Executive Chips */}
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

                  {/* BCC & Reply-To */}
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

                  {/* Subject */}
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

                  {/* Greeting Body */}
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

                  {/* Attachment Summary + Send Button */}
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
                    {/* Email Header */}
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

                    {/* Email Metadata Bar */}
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

                    {/* Email Body */}
                    <div className="p-6 space-y-3 text-sm leading-relaxed">
                      {greetingBody
                        .split(/\n{2,}/)
                        .filter((b) => b.trim())
                        .map((block, idx) => (
                          <p key={idx} className="whitespace-pre-line text-slate-700">
                            {block}
                          </p>
                        ))}

                      {(role || joiningDate || compensation) && (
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
                            {joiningDate && (
                              <div className="flex justify-between">
                                <span className="text-slate-500 font-semibold">Joining Date</span>
                                <span className="font-bold text-slate-900">{joiningDate}</span>
                              </div>
                            )}
                            {compensation && (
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

                    {/* Footer */}
                    <div className="bg-slate-50 border-t border-slate-200 px-5 py-3 text-center text-[11px] text-slate-500">
                      INZOVATE TECHNOLOGIES PRIVATE LIMITED • hr@inzovate-technologies.com
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </form>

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
              No offer letters dispatched yet. Upload an Offer Letter PDF above to send your first one!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-900/50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Candidate / To</th>
                    <th className="px-5 py-3">Role</th>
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
                        <td className="px-5 py-3 text-xs font-semibold">{parsed.role || "-"}</td>
                        <td className="px-5 py-3 text-xs text-blue-600 font-medium">
                          {parsed.fileName || "Offer-Letter.pdf"}
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-500">
                          {parsed.cc || "—"}
                        </td>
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
