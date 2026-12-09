import React, { useState, useEffect } from "react";
import { db, auth } from "./firebase";
import {
  collection,
  doc,
  onSnapshot,
  runTransaction,
  deleteDoc,
  serverTimestamp,
} from "firebase/firestore";
import {
  signInWithEmailAndPassword,
  onAuthStateChanged,
  signOut,
  setPersistence,
  browserSessionPersistence,
} from "firebase/auth";
import { jsPDF } from "jspdf";
import {
  Target,
  ShieldCheck,
  Lock,
  CheckCircle2,
  AlertTriangle,
  Users,
  CalendarDays,
  Clock,
  Phone,
  Mail,
  User,
  Copy,
  Trash2,
  X,
  ArrowLeft,
  KeyRound,
  LogOut,
  Download,
  FileDown,
} from "lucide-react";

// ==========================================
// QUICK CONFIGURATION (Edit anytime)
// ==========================================
const TOTAL_SLOTS = 7;
const LOCK_CATEGORY_TO_OPEN_SIGHT = true; // Change to false later to allow other categories
const COACH_SESSION_TIMEOUT_MINUTES = 15; // Auto-locks Coach Roster after 15 minutes
const STORAGE_KEY = "chrc_confirmed_pass_2026";

const BATCH_DAYS = [
  { id: "tue_thu", label: "Tuesday & Thursday Batch" },
  { id: "wed_fri", label: "Wednesday & Friday Batch" },
];

const SESSIONS = [
  { id: "evening_1", label: "Evening Session 1 (03:30 PM – 04:30 PM)" },
  { id: "evening_2", label: "Evening Session 2 (04:30 PM – 05:30 PM)" },
  { id: "evening_3", label: "Evening Session 3 (05:30 PM – 06:30 PM)" },
  { id: "evening_4", label: "Evening Session 4 (06:30 PM – 07:30 PM)" },
];

const CATEGORIES = [
  "Open Sight (Beginner)",
  "10m Air Rifle (Peep Sight)",
  "50m Prone / 3P",
];

export default function App() {
  const [selectedBatchDays, setSelectedBatchDays] = useState(BATCH_DAYS[0].id);
  const [selectedSession, setSelectedSession] = useState(SESSIONS[0].id);
  const [selectedSlot, setSelectedSlot] = useState(null);

  const [allBookings, setAllBookings] = useState([]);
  const [loadingBookings, setLoadingBookings] = useState(true);

  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [rifleNumber, setRifleNumber] = useState("");

  // Popup & Confirmation State
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [modalConfirmed, setModalConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Dedicated Booked Pass View (persisted in localStorage)
  const [confirmedPass, setConfirmedPass] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Coach Login Modal State
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [coachMobileInput, setCoachMobileInput] = useState("");
  const [coachPasswordInput, setCoachPasswordInput] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [coachUnlocked, setCoachUnlocked] = useState(false);

  // Monitor Firebase Auth Session (no hardcoded number in frontend)
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (user && user.email && user.email.endsWith("@chrc.admin")) {
        setCoachUnlocked(true);
      } else {
        setCoachUnlocked(false);
      }
    });
    return () => unsubAuth();
  }, []);

  // Auto-logout Coach Roster after COACH_SESSION_TIMEOUT_MINUTES
  useEffect(() => {
    if (!coachUnlocked) return;

    const timeoutMs = COACH_SESSION_TIMEOUT_MINUTES * 60 * 1000;
    const timer = setTimeout(async () => {
      await signOut(auth);
      setCoachUnlocked(false);
      alert("Coach Roster locked automatically after 15 minutes for security.");
    }, timeoutMs);

    return () => clearTimeout(timer);
  }, [coachUnlocked]);

  // Real-time listener for all batch bookings
  useEffect(() => {
    setLoadingBookings(true);
    const colRef = collection(db, "batch_bookings");
    const unsubscribe = onSnapshot(
      colRef,
      (snapshot) => {
        const list = [];
        snapshot.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() });
        });
        setAllBookings(list);
        setLoadingBookings(false);
      },
      (err) => {
        console.error("Firestore error:", err);
        setErrorMsg(
          "Database connection error. Check your src/firebase.js config and Firestore rules."
        );
        setLoadingBookings(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const currentSlotBookings = allBookings.filter(
    (b) =>
      b.batchDaysId === selectedBatchDays && b.sessionId === selectedSession
  );

  const getSlotBooking = (slotNum) =>
    currentSlotBookings.find((b) => (b.slot || b.lane) === slotNum);

  const handleSlotClick = (slotNum) => {
    setErrorMsg("");
    const existing = getSlotBooking(slotNum);
    if (existing) {
      setErrorMsg(
        `Slot Occupied! Slot ${String(slotNum).padStart(
          2,
          "0"
        )} is already booked by ${existing.shooterName}. Please select another available green slot.`
      );
      return;
    }
    setSelectedSlot(slotNum === selectedSlot ? null : slotNum);
  };

  const handleOpenPreviewPopup = (e) => {
    e.preventDefault();
    setErrorMsg("");

    const cleanMobile = mobile.replace(/\D/g, "");
    const cleanEmail = email.trim().toLowerCase();

    if (!selectedSlot) {
      setErrorMsg("Please select an available green slot first.");
      return;
    }
    if (fullName.trim().length < 2) {
      setErrorMsg("Please enter the shooter's full name.");
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      setErrorMsg("Please enter a valid 10-digit Indian mobile number.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg("Please enter a valid Email ID.");
      return;
    }

    const existingMobileBooking = allBookings.find(
      (b) => b.mobile === cleanMobile
    );
    if (existingMobileBooking) {
      const bLabel =
        BATCH_DAYS.find((d) => d.id === existingMobileBooking.batchDaysId)
          ?.label || existingMobileBooking.batchDaysId;
      const sLabel =
        SESSIONS.find((s) => s.id === existingMobileBooking.sessionId)?.label ||
        existingMobileBooking.sessionId;
      const bookedNum = existingMobileBooking.slot || existingMobileBooking.lane;

      setErrorMsg(
        `Duplicate Mobile Number: ${cleanMobile} is already registered in ${bLabel} (${sLabel} • Slot ${String(
          bookedNum
        ).padStart(2, "0")}). Only 1 slot per shooter is allowed.`
      );
      return;
    }

    setModalConfirmed(false);
    setShowConfirmModal(true);
  };

  const handleFinalLockBooking = async () => {
    if (!modalConfirmed) return;

    setSubmitting(true);
    setErrorMsg("");
    const cleanMobile = mobile.replace(/\D/g, "");
    const cleanEmail = email.trim().toLowerCase();
    const activeCategory = LOCK_CATEGORY_TO_OPEN_SIGHT
      ? CATEGORIES[0]
      : category;

    const slotDocId = `${selectedBatchDays}_${selectedSession}_S${selectedSlot}`;
    const mobileLockDocId = `MOBILE_${cleanMobile}`;

    const slotRef = doc(db, "batch_bookings", slotDocId);
    const mobileRef = doc(db, "batch_mobile_locks", mobileLockDocId);

    try {
      await runTransaction(db, async (transaction) => {
        const slotSnap = await transaction.get(slotRef);
        const mobileSnap = await transaction.get(mobileRef);

        if (slotSnap.exists()) {
          throw new Error(
            `This slot is already occupied! Slot ${String(
              selectedSlot
            ).padStart(2, "0")} was just taken. Please select another slot.`
          );
        }

        if (mobileSnap.exists()) {
          const prev = mobileSnap.data();
          const prevSlot = prev.slot || prev.lane;
          throw new Error(
            `Mobile number ${cleanMobile} is already registered (${prev.batchDaysLabel} • Slot ${String(
              prevSlot
            ).padStart(2, "0")}). Only one slot per shooter is allowed.`
          );
        }

        const batchDaysLabel =
          BATCH_DAYS.find((d) => d.id === selectedBatchDays)?.label ||
          selectedBatchDays;
        const sessionLabel =
          SESSIONS.find((s) => s.id === selectedSession)?.label ||
          selectedSession;

        const bookingPayload = {
          batchDaysId: selectedBatchDays,
          batchDaysLabel,
          sessionId: selectedSession,
          sessionLabel,
          slot: selectedSlot,
          shooterName: fullName.trim(),
          mobile: cleanMobile,
          email: cleanEmail,
          category: activeCategory,
          rifleNumber: rifleNumber.trim() || "Club Rifle",
          createdAt: serverTimestamp(),
        };

        transaction.set(slotRef, bookingPayload);
        transaction.set(mobileRef, {
          batchDaysId: selectedBatchDays,
          batchDaysLabel,
          sessionId: selectedSession,
          slot: selectedSlot,
          shooterName: fullName.trim(),
          email: cleanEmail,
          slotDocId,
        });
      });

      const batchDaysLabel =
        BATCH_DAYS.find((d) => d.id === selectedBatchDays)?.label ||
        selectedBatchDays;
      const sessionLabel =
        SESSIONS.find((s) => s.id === selectedSession)?.label ||
        selectedSession;

      const passData = {
        passId: `CHRC-${selectedBatchDays.toUpperCase()}-S${String(
          selectedSlot
        ).padStart(2, "0")}`,
        batchDaysLabel,
        sessionLabel,
        slot: selectedSlot,
        shooterName: fullName.trim(),
        mobile: cleanMobile,
        email: cleanEmail,
        category: activeCategory,
        rifleNumber: rifleNumber.trim() || "Club Rifle",
      };

      localStorage.setItem(STORAGE_KEY, JSON.stringify(passData));
      setConfirmedPass(passData);

      setShowConfirmModal(false);
      setModalConfirmed(false);
      setSelectedSlot(null);
      setFullName("");
      setMobile("");
      setEmail("");
      setRifleNumber("");
    } catch (err) {
      setShowConfirmModal(false);
      setModalConfirmed(false);
      setSelectedSlot(null);
      setErrorMsg(err.message || "Failed to lock slot. Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  // Generate & Download Formatted PDF Pass
  const handleDownloadPassPdf = () => {
    if (!confirmedPass) return;

    const docPdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a5",
    });

    const pageWidth = docPdf.internal.pageSize.getWidth();

    // Top Header Banner
    docPdf.setFillColor(15, 23, 42); // Dark Slate
    docPdf.rect(0, 0, pageWidth, 34, "F");

    // Emerald Accent Strip
    docPdf.setFillColor(16, 185, 129);
    docPdf.rect(0, 34, pageWidth, 2.5, "F");

    // Header Title
    docPdf.setTextColor(255, 255, 255);
    docPdf.setFont("helvetica", "bold");
    docPdf.setFontSize(15);
    docPdf.text("Chennai Rifle Club", pageWidth / 2, 14, { align: "center" });

    docPdf.setFont("helvetica", "normal");
    docPdf.setFontSize(9.5);
    docPdf.setTextColor(167, 243, 208);
    docPdf.text("OFFICIAL PRACTICE BATCH PASS", pageWidth / 2, 22, {
      align: "center",
    });

    docPdf.setFontSize(8);
    docPdf.setTextColor(148, 163, 184);
    docPdf.text(`Pass ID: ${confirmedPass.passId}`, pageWidth / 2, 29, {
      align: "center",
    });

    // Main Card Container
    docPdf.setDrawColor(203, 213, 225);
    docPdf.setFillColor(248, 250, 252);
    docPdf.roundedRect(12, 44, pageWidth - 24, 114, 3, 3, "FD");

    // Highlighted Slot Badge
    docPdf.setFillColor(236, 253, 245);
    docPdf.setDrawColor(16, 185, 129);
    docPdf.roundedRect(18, 50, pageWidth - 36, 16, 2, 2, "FD");

    docPdf.setFont("helvetica", "bold");
    docPdf.setFontSize(12);
    docPdf.setTextColor(6, 95, 70);
    docPdf.text(
      `RESERVED SLOT: SLOT ${String(confirmedPass.slot).padStart(2, "0")}`,
      pageWidth / 2,
      57,
      { align: "center" }
    );

    docPdf.setFont("helvetica", "normal");
    docPdf.setFontSize(8);
    docPdf.setTextColor(4, 120, 87);
    docPdf.text("Any open lane can be used at the range", pageWidth / 2, 62.5, {
      align: "center",
    });

    // Details Rows
    const rows = [
      ["Shooter Name", confirmedPass.shooterName],
      ["Mobile Number", confirmedPass.mobile],
      ["Email ID", confirmedPass.email || "-"],
      ["Practice Days", confirmedPass.batchDaysLabel],
      ["Session Timing", confirmedPass.sessionLabel],
      ["Category", confirmedPass.category],
      ["Weapon / Rifle", confirmedPass.rifleNumber || "Club Rifle"],
    ];

    let yPos = 76;
    rows.forEach(([label, value], index) => {
      docPdf.setFont("helvetica", "bold");
      docPdf.setFontSize(9);
      docPdf.setTextColor(100, 116, 139);
      docPdf.text(label, 18, yPos);

      docPdf.setFont("helvetica", "bold");
      docPdf.setFontSize(9.5);
      docPdf.setTextColor(15, 23, 42);
      const wrappedValue = docPdf.splitTextToSize(String(value), 68);
      docPdf.text(wrappedValue, pageWidth - 18, yPos, { align: "right" });

      if (index < rows.length - 1) {
        docPdf.setDrawColor(226, 232, 240);
        docPdf.line(18, yPos + 4, pageWidth - 18, yPos + 4);
      }
      yPos += 11.5;
    });

    // Footer Instructions
    docPdf.setFont("helvetica", "italic");
    docPdf.setFontSize(8);
    docPdf.setTextColor(71, 85, 105);
    docPdf.text(
      "Present this PDF pass at the range entrance prior to your session.",
      pageWidth / 2,
      168,
      { align: "center" }
    );
    docPdf.text(
      "Slot is non-transferable • Max 7 shooters per batch",
      pageWidth / 2,
      173,
      { align: "center" }
    );

    const safeName = confirmedPass.shooterName
      .trim()
      .replace(/[^a-zA-Z0-9]/g, "_");
    docPdf.save(
      `CHRC_Pass_${safeName}_S${String(confirmedPass.slot).padStart(2, "0")}.pdf`
    );
  };

  // Authenticate Coach via Firebase Server-Side Auth (no hardcoded mobile check)
  const handleCoachLogin = async (e) => {
    e.preventDefault();
    setLoginError("");
    const cleanPhone = coachMobileInput.replace(/\D/g, "");

    if (cleanPhone.length !== 10) {
      setLoginError("Please enter a valid 10-digit mobile number.");
      return;
    }

    setLoginLoading(true);
    try {
      await setPersistence(auth, browserSessionPersistence);
      await signInWithEmailAndPassword(
        auth,
        `${cleanPhone}@chrc.admin`,
        coachPasswordInput
      );
      setCoachUnlocked(true);
      setShowLoginModal(false);
      setCoachMobileInput("");
      setCoachPasswordInput("");
    } catch (err) {
      setLoginError("Invalid credentials or unauthorized account.");
    } finally {
      setLoginLoading(false);
    }
  };

  const handleCoachLock = async () => {
    await signOut(auth);
    setCoachUnlocked(false);
  };

  const handleCoachDeleteBooking = async (booking) => {
    const slotNum = booking.slot || booking.lane;
    if (
      !window.confirm(
        `Release Slot ${slotNum} booked by ${booking.shooterName}?`
      )
    )
      return;

    try {
      await deleteDoc(doc(db, "batch_bookings", booking.id));
      await deleteDoc(doc(db, "batch_mobile_locks", `MOBILE_${booking.mobile}`));
      if (confirmedPass && confirmedPass.mobile === booking.mobile) {
        localStorage.removeItem(STORAGE_KEY);
        setConfirmedPass(null);
      }
    } catch (err) {
      alert("Error removing booking: " + err.message);
    }
  };

  const handleExportCsv = () => {
    if (allBookings.length === 0) {
      alert("No bookings available to export.");
      return;
    }

    const headers = [
      "Batch Days",
      "Session Timing",
      "Slot",
      "Shooter Name",
      "Mobile",
      "Email",
      "Category",
      "Weapon",
    ];

    const sorted = [...allBookings].sort((a, b) => {
      if (a.batchDaysId !== b.batchDaysId)
        return a.batchDaysId.localeCompare(b.batchDaysId);
      if (a.sessionId !== b.sessionId)
        return a.sessionId.localeCompare(b.sessionId);
      return (a.slot || a.lane) - (b.slot || b.lane);
    });

    const rows = sorted.map((b) => [
      `"${b.batchDaysLabel || b.batchDaysId}"`,
      `"${b.sessionLabel || b.sessionId}"`,
      `"SLOT ${String(b.slot || b.lane).padStart(2, "0")}"`,
      `"${b.shooterName}"`,
      `"${b.mobile}"`,
      `"${b.email || "-"}"`,
      `"${b.category}"`,
      `"${b.rifleNumber || "Club Rifle"}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "CHRC_Batch_Roster.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleClosePassAndReturn = () => {
    localStorage.removeItem(STORAGE_KEY);
    setConfirmedPass(null);
  };

  const copyPassText = () => {
    if (!confirmedPass) return;
    const text = `CHRC PRACTICE BATCH PASS\nID: ${confirmedPass.passId}\nShooter: ${confirmedPass.shooterName}\nMobile: ${confirmedPass.mobile}\nEmail: ${confirmedPass.email}\nBatch Days: ${confirmedPass.batchDaysLabel}\nTiming: ${confirmedPass.sessionLabel}\nBatch Slot: SLOT ${String(
      confirmedPass.slot
    ).padStart(2, "0")} (Any open lane at range)\nCategory: ${confirmedPass.category}`;
    navigator.clipboard.writeText(text);
    alert("Batch Pass copied to clipboard!");
  };

  const availableCount = TOTAL_SLOTS - currentSlotBookings.length;
  const activeBatchLabel =
    BATCH_DAYS.find((d) => d.id === selectedBatchDays)?.label || "";
  const activeSessionLabel =
    SESSIONS.find((s) => s.id === selectedSession)?.label || "";
  const displayCategory = LOCK_CATEGORY_TO_OPEN_SIGHT
    ? CATEGORIES[0]
    : category;

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 pb-16">
      {/* Top Bar */}
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
              <Target className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white">
                Chennai Rifle Club — Batch Slot Booking
              </h1>
              <p className="text-xs text-slate-400">
                Select an available batch slot • Any open lane can be used at the range
              </p>
            </div>
          </div>

          {coachUnlocked ? (
            <button
              onClick={handleCoachLock}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 transition"
            >
              <LogOut className="w-4 h-4 text-rose-400" />
              Lock Coach Roster
            </button>
          ) : (
            <button
              onClick={() => {
                setLoginError("");
                setShowLoginModal(true);
              }}
              className="flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 transition"
            >
              <Users className="w-4 h-4 text-amber-400" />
              Coach Roster
            </button>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 pt-6 space-y-6">
        {/* Global Error Banner */}
        {errorMsg && (
          <div className="flex items-start gap-3 p-4 rounded-xl bg-rose-500/10 border border-rose-500/40 text-rose-200 text-sm">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="flex-1">{errorMsg}</div>
            <button onClick={() => setErrorMsg("")}>
              <X className="w-4 h-4 text-rose-400" />
            </button>
          </div>
        )}

        {/* DEDICATED CONFIRMATION SCREEN */}
        {confirmedPass ? (
          <div className="relative max-w-lg mx-auto mt-6 bg-slate-900/90 border border-emerald-500/40 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
            {/* Top-Right Close Button */}
            <button
              type="button"
              onClick={handleClosePassAndReturn}
              title="Close pass and return to slot grid"
              className="absolute top-4 right-4 p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center space-y-2 pt-1">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white">
                Batch Slot is Booked for You!
              </h2>
              <p className="text-xs text-slate-400">
                Download your PDF pass below and show it at the range.
              </p>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 space-y-3 text-xs">
              <div className="flex justify-between items-center pb-2.5 border-b border-slate-800">
                <span className="text-slate-400">Pass ID</span>
                <span className="font-mono-code font-bold text-emerald-400">
                  {confirmedPass.passId}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Shooter Name</span>
                <span className="font-bold text-white text-right">
                  {confirmedPass.shooterName}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Mobile Number</span>
                <span className="font-mono-code font-semibold text-white">
                  {confirmedPass.mobile}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Email ID</span>
                <span className="text-slate-200 text-right break-all">
                  {confirmedPass.email}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Practice Days</span>
                <span className="font-semibold text-emerald-300 text-right">
                  {confirmedPass.batchDaysLabel}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Session Timing</span>
                <span className="text-white text-right">
                  {confirmedPass.sessionLabel}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Reserved Slot</span>
                <span className="font-mono-code font-bold text-amber-400">
                  SLOT {String(confirmedPass.slot).padStart(2, "0")} (Any open lane)
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Category</span>
                <span className="text-slate-200">{confirmedPass.category}</span>
              </div>
            </div>

            <div className="space-y-2.5">
              <button
                onClick={handleDownloadPassPdf}
                className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition shadow-lg shadow-emerald-500/20"
              >
                <FileDown className="w-4 h-4" /> Download PDF Pass
              </button>

              <button
                onClick={copyPassText}
                className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs flex items-center justify-center gap-2 transition"
              >
                <Copy className="w-3.5 h-3.5" /> Copy Booking Pass Text
              </button>

              <button
                type="button"
                onClick={handleClosePassAndReturn}
                className="w-full py-2.5 rounded-xl bg-slate-900 border border-slate-700 hover:bg-slate-800 text-slate-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Slot Grid
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Weekday Batch & Timing Selector */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-900/70 border border-slate-800 p-4 rounded-2xl">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  <CalendarDays className="w-3.5 h-3.5 text-emerald-400" /> Practice Days Batch
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {BATCH_DAYS.map((batch) => {
                    const isSelected = selectedBatchDays === batch.id;
                    return (
                      <button
                        key={batch.id}
                        type="button"
                        onClick={() => {
                          setSelectedBatchDays(batch.id);
                          setSelectedSlot(null);
                          setErrorMsg("");
                        }}
                        className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold transition text-left ${
                          isSelected
                            ? "bg-emerald-500/20 border-emerald-400 text-emerald-300 shadow-sm"
                            : "bg-slate-950 border-slate-700 text-slate-300 hover:border-slate-500"
                        }`}
                      >
                        {batch.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  <Clock className="w-3.5 h-3.5 text-emerald-400" /> Batch Timing Session
                </label>
                <select
                  value={selectedSession}
                  onChange={(e) => {
                    setSelectedSession(e.target.value);
                    setSelectedSlot(null);
                    setErrorMsg("");
                  }}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  {SESSIONS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Main 2-Column Layout: Slots Available Grid + Registration Form */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Slots Available Map (7 Slots) */}
              <div className="lg:col-span-7 bg-slate-900/70 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <div>
                      <h2 className="font-bold text-white text-base">
                        Slots Available ({availableCount}/{TOTAL_SLOTS} Open)
                      </h2>
                      <p className="text-xs text-emerald-400 font-medium">
                        {activeBatchLabel} • Shooters can use any open lane on range
                      </p>
                    </div>
                    <div className="flex items-center gap-4 text-xs">
                      <span className="flex items-center gap-1.5 text-emerald-400">
                        <span className="w-3 h-3 rounded bg-emerald-500/20 border border-emerald-500"></span>
                        Available
                      </span>
                      <span className="flex items-center gap-1.5 text-amber-400">
                        <span className="w-3 h-3 rounded bg-amber-500 border border-amber-300"></span>
                        Selected
                      </span>
                      <span className="flex items-center gap-1.5 text-rose-400">
                        <span className="w-3 h-3 rounded bg-rose-500/20 border border-rose-500"></span>
                        Occupied
                      </span>
                    </div>
                  </div>

                  {/* Batch Capacity Indicator */}
                  <div className="mb-6">
                    <div className="h-2 w-4/5 mx-auto rounded-full bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_20px_rgba(52,211,153,0.5)]"></div>
                    <p className="text-center text-[11px] font-mono-code tracking-[0.2em] text-slate-400 uppercase mt-2">
                      ▲ Batch Capacity: {TOTAL_SLOTS} Shooters Max (Any Open Lane) ▲
                    </p>
                  </div>

                  {/* 7 Slots Grid */}
                  {loadingBookings ? (
                    <div className="py-16 text-center text-sm text-slate-400">
                      Loading live slot availability...
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                      {Array.from({ length: TOTAL_SLOTS }, (_, idx) => {
                        const slotNum = idx + 1;
                        const booked = getSlotBooking(slotNum);
                        const isSelected = selectedSlot === slotNum;

                        let cardStyle =
                          "bg-emerald-500/10 border-emerald-500/40 hover:border-emerald-400 hover:bg-emerald-500/20 text-emerald-300 cursor-pointer";
                        if (booked) {
                          cardStyle =
                            "bg-rose-500/10 border-rose-500/40 text-rose-300 cursor-not-allowed opacity-85";
                        } else if (isSelected) {
                          cardStyle =
                            "bg-amber-500 border-amber-300 text-slate-950 font-bold shadow-lg shadow-amber-500/20 scale-[1.03] cursor-pointer";
                        }

                        return (
                          <button
                            key={slotNum}
                            type="button"
                            onClick={() => handleSlotClick(slotNum)}
                            className={`p-3.5 rounded-xl border text-center transition-all flex flex-col items-center justify-center min-h-[84px] ${cardStyle}`}
                          >
                            <span className="font-mono-code text-sm font-bold">
                              SLOT {String(slotNum).padStart(2, "0")}
                            </span>
                            <span className="text-[11px] mt-1 truncate w-full px-1">
                              {booked
                                ? booked.shooterName.split(" ")[0]
                                : isSelected
                                ? "SELECTED"
                                : "AVAILABLE"}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="mt-6 pt-4 border-t border-slate-800 text-xs text-slate-400 flex items-center justify-between">
                  <span>Flexible Lane Allocation at Range</span>
                  <span>Max {TOTAL_SLOTS} Shooters / Batch</span>
                </div>
              </div>

              {/* Right: Shooter Registration Form */}
              <div className="lg:col-span-5 bg-slate-900/70 border border-slate-800 rounded-2xl p-5">
                <h2 className="font-bold text-white text-base mb-1">
                  Shooter Registration
                </h2>
                <p className="text-xs text-slate-400 mb-4">
                  Selected:{" "}
                  <span className="text-emerald-400 font-semibold">
                    {activeBatchLabel}
                  </span>{" "}
                  •{" "}
                  {selectedSlot ? (
                    <span className="font-mono-code font-bold text-amber-400">
                      SLOT {String(selectedSlot).padStart(2, "0")}
                    </span>
                  ) : (
                    <span className="text-slate-500">Pick an available slot</span>
                  )}
                </p>

                <form onSubmit={handleOpenPreviewPopup} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Shooter Full Name *
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                      <input
                        type="text"
                        required
                        placeholder="Enter full name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Mobile Number (1 Slot per Number) *
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                      <input
                        type="tel"
                        required
                        maxLength={10}
                        placeholder="10-digit mobile number"
                        value={mobile}
                        onChange={(e) =>
                          setMobile(e.target.value.replace(/\D/g, ""))
                        }
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-3.5 py-2.5 text-sm font-mono-code text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Email ID *
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                      <input
                        type="email"
                        required
                        placeholder="shooter@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  {/* Shooting Category */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-semibold text-slate-300">
                        Shooting Event / Category *
                      </label>
                      {LOCK_CATEGORY_TO_OPEN_SIGHT && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-amber-400 font-medium">
                          <Lock className="w-3 h-3" /> Fixed Batch Category
                        </span>
                      )}
                    </div>

                    {LOCK_CATEGORY_TO_OPEN_SIGHT ? (
                      <div className="w-full bg-slate-950/90 border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-sm text-slate-200 flex items-center justify-between cursor-not-allowed">
                        <span>{CATEGORIES[0]}</span>
                        <Lock className="w-3.5 h-3.5 text-slate-500" />
                      </div>
                    ) : (
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                      >
                        {CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Rifle Serial / Club Weapon No. (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Club NX100 #4 or Personal"
                      value={rifleNumber}
                      onChange={(e) => setRifleNumber(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={!selectedSlot}
                    className="w-full py-3 rounded-xl font-bold text-sm bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 transition flex items-center justify-center gap-2 mt-2"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    {selectedSlot
                      ? `Preview & Confirm Slot ${String(selectedSlot).padStart(
                          2,
                          "0"
                        )}`
                      : "Select an Available Slot First"}
                  </button>
                </form>
              </div>
            </div>
          </>
        )}

        {/* Coach Roster View (Unlocked ONLY via Firebase Auth) */}
        {coachUnlocked && (
          <div className="bg-slate-900 border border-slate-700 rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-white text-base">
                  Coach Roster — {activeBatchLabel} ({currentSlotBookings.length}
                  /{TOTAL_SLOTS} Booked)
                </h3>
                <p className="text-[11px] text-amber-400/90">
                  Total Registered Across All Batches: {allBookings.length} • Auto-locks in {COACH_SESSION_TIMEOUT_MINUTES} mins
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold transition"
                >
                  <Download className="w-3.5 h-3.5" /> Export All (CSV)
                </button>
                <select
                  value={selectedBatchDays}
                  onChange={(e) => setSelectedBatchDays(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                >
                  {BATCH_DAYS.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedSession}
                  onChange={(e) => setSelectedSession(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                >
                  {SESSIONS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {currentSlotBookings.length === 0 ? (
              <p className="text-xs text-slate-400">
                No bookings yet for this batch & session.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-2.5 px-3">Slot</th>
                      <th className="py-2.5 px-3">Shooter Name</th>
                      <th className="py-2.5 px-3">Mobile</th>
                      <th className="py-2.5 px-3">Email ID</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3">Weapon</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...currentSlotBookings]
                      .sort(
                        (a, b) => (a.slot || a.lane) - (b.slot || b.lane)
                      )
                      .map((b) => {
                        const sNum = b.slot || b.lane;
                        return (
                          <tr
                            key={b.id}
                            className="border-b border-slate-800/60 hover:bg-slate-800/40"
                          >
                            <td className="py-2.5 px-3 font-mono-code font-bold text-amber-400">
                              SLOT {String(sNum).padStart(2, "0")}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-white">
                              {b.shooterName}
                            </td>
                            <td className="py-2.5 px-3 font-mono-code">
                              {b.mobile}
                            </td>
                            <td className="py-2.5 px-3 text-slate-300">
                              {b.email || "—"}
                            </td>
                            <td className="py-2.5 px-3">{b.category}</td>
                            <td className="py-2.5 px-3 text-slate-400">
                              {b.rifleNumber}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                onClick={() => handleCoachDeleteBooking(b)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-500/20 text-rose-300 hover:bg-rose-500/30"
                              >
                                <Trash2 className="w-3.5 h-3.5" /> Release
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
        )}
      </main>

      {/* SEPARATE PREVIEW & CONFIRMATION POPUP MODAL */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5 text-amber-400">
                <Lock className="w-5 h-5" />
                <h3 className="text-base font-bold text-white">
                  Booking Preview & Final Confirmation
                </h3>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowConfirmModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-300">
              Review all details carefully before locking your slot:
            </p>

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Shooter Name:</span>
                <span className="font-bold text-white text-right">
                  {fullName.trim()}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Mobile Number:</span>
                <span className="font-mono-code font-semibold text-white">
                  {mobile}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Email ID:</span>
                <span className="text-slate-200 text-right break-all">
                  {email.trim().toLowerCase()}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Category:</span>
                <span className="font-medium text-slate-200">
                  {displayCategory}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Weapon / Rifle:</span>
                <span className="text-slate-200">
                  {rifleNumber.trim() || "Club Rifle"}
                </span>
              </div>
              <div className="border-t border-slate-800 my-1 pt-2 flex justify-between gap-2">
                <span className="text-slate-400">Practice Days:</span>
                <span className="font-semibold text-emerald-400">
                  {activeBatchLabel}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Batch Timing:</span>
                <span className="text-white text-right">
                  {activeSessionLabel}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Batch Slot:</span>
                <span className="font-mono-code font-bold text-amber-400">
                  SLOT {String(selectedSlot).padStart(2, "0")} (Any open lane)
                </span>
              </div>
            </div>

            <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/40 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={modalConfirmed}
                onChange={(e) => setModalConfirmed(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-amber-500 shrink-0"
              />
              <span className="text-xs text-amber-200 leading-relaxed">
                I confirm that my details are accurate.{" "}
                <strong>
                  Once selected and confirmed, this batch and slot cannot be
                  changed or transferred
                </strong>
                , and only one slot is permitted per shooter.
              </span>
            </label>

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowConfirmModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition"
              >
                Edit Details
              </button>
              <button
                type="button"
                disabled={!modalConfirmed || submitting}
                onClick={handleFinalLockBooking}
                className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-xs font-bold text-slate-950 transition"
              >
                {submitting ? "Locking Slot..." : "Confirm & Lock Permanently"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HEAD COACH MOBILE + PASSWORD LOGIN MODAL */}
      {showLoginModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCoachLogin}
            className="bg-slate-900 border border-slate-700 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-amber-400">
                <KeyRound className="w-5 h-5" />
                <h3 className="font-bold text-white text-base">
                  Head Coach Login
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowLoginModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loginError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/40 text-rose-200 text-xs">
                {loginError}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Coach Mobile Number
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                  <input
                    type="tel"
                    required
                    autoFocus
                    maxLength={10}
                    placeholder="10-digit Coach Mobile"
                    value={coachMobileInput}
                    onChange={(e) =>
                      setCoachMobileInput(e.target.value.replace(/\D/g, ""))
                    }
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-3.5 py-2.5 text-sm font-mono-code text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    required
                    placeholder="Enter Coach Password"
                    value={coachPasswordInput}
                    onChange={(e) => setCoachPasswordInput(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowLoginModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loginLoading}
                className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
              >
                {loginLoading ? "Verifying..." : "Unlock Roster"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}