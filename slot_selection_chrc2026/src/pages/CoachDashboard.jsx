import React, { useState, useEffect } from "react";
import {
  Users,
  ClipboardCheck,
  Download,
  Edit3,
  Trash2,
  Check,
  X,
  CalendarOff,
  Save,
  UserCheck,
  Award,
  Plus,
  Lock,
  Eye,
  EyeOff,
} from "lucide-react";
import {
  TOTAL_SLOTS,
  BATCH_DAYS,
  SESSIONS,
  CATEGORIES,
} from "../constants";

export default function CoachDashboard({
  selectedBatchDays,
  setSelectedBatchDays,
  selectedSession,
  setSelectedSession,
  currentSlotBookings,
  allAttendance,
  attendanceDate,
  setAttendanceDate,
  onMarkSessionHoliday,
  onSaveBatchAttendance,
  onSyncSchedule,
  onSaveEditShooter,
  onDeleteBooking,
  onExportCsv,
  currentCoach,
  onUpdateCoachProfile,
  onChangeCoachPassword,
}) {
  const [coachTab, setCoachTab] = useState("roster"); // "roster" | "attendance" | "profile"
  const [editingBooking, setEditingBooking] = useState(null);
  const [editForm, setEditForm] = useState({
    shooterName: "",
    mobile: "",
    email: "",
    category: CATEGORIES[0],
    rifleNumber: "",
  });

  const [removeTarget, setRemoveTarget] = useState(null);
  const [removeCountdown, setRemoveCountdown] = useState(5);

  useEffect(() => {
    if (!removeTarget) return;
    setRemoveCountdown(5);
    const timer = setInterval(() => {
      setRemoveCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [removeTarget]);

  // Draft attendance state (saved to Firestore only when confirmed)
  const [draftAttendance, setDraftAttendance] = useState({});
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [showSaveConfirm, setShowSaveConfirm] = useState(false);
  const [savingAttendance, setSavingAttendance] = useState(false);

  const activeBatchLabel =
    BATCH_DAYS.find((d) => d.id === selectedBatchDays)?.label || "";
  const activeSessionLabel =
    SESSIONS.find((s) => s.id === selectedSession)?.label || "";

  // Check if the entire current session is marked as a holiday on this date
  const isSessionHoliday =
    currentSlotBookings.length > 0 &&
    currentSlotBookings.every(
      (b) => allAttendance[attendanceDate]?.[b.id] === "holiday"
    );

  // Sync draft attendance whenever date, batch, session, or Firestore data changes
  useEffect(() => {
    const savedForDate = allAttendance[attendanceDate] || {};
    const initialDraft = {};
    currentSlotBookings.forEach((b) => {
      initialDraft[b.id] = savedForDate[b.id] || "absent";
    });
    setDraftAttendance(initialDraft);
    setHasUnsavedChanges(false);
  }, [
    attendanceDate,
    selectedBatchDays,
    selectedSession,
    allAttendance,
    currentSlotBookings.length,
  ]);

  const handleTogglePresentDraft = (bookingId) => {
    setDraftAttendance((prev) => ({
      ...prev,
      [bookingId]: prev[bookingId] === "present" ? "absent" : "present",
    }));
    setHasUnsavedChanges(true);
  };

  const handleConfirmSaveAttendance = async () => {
    setSavingAttendance(true);
    const ok = await onSaveBatchAttendance(currentSlotBookings, draftAttendance);
    setSavingAttendance(false);
    setShowSaveConfirm(false);
    if (ok) {
      setHasUnsavedChanges(false);
    }
  };

  const handleDateChange = (e) => {
    const newDate = e.target.value;
    setAttendanceDate(newDate);

    if (!newDate) return;
    const [y, m, d] = newDate.split("-").map(Number);
    const dow = new Date(y, m - 1, d).getDay(); // 0=Sun, 2=Tue, 3=Wed, 4=Thu, 5=Fri

    if (dow === 3 || dow === 5) {
      setSelectedBatchDays("wed_fri");
    } else if (dow === 2 || dow === 4) {
      setSelectedBatchDays("tue_thu");
    }
  };

  const openEditModal = (booking) => {
    setEditingBooking(booking);
    setEditForm({
      shooterName: booking.shooterName || "",
      mobile: booking.mobile || "",
      email: booking.email || "",
      category: booking.category || CATEGORIES[0],
      rifleNumber: booking.rifleNumber || "Club Rifle",
    });
  };

  const handleSubmitEdit = async (e) => {
    e.preventDefault();
    const ok = await onSaveEditShooter(editingBooking, editForm);
    if (ok) setEditingBooking(null);
  };

  const handleSwitchToAttendance = () => {
    setCoachTab("attendance");
    if (onSyncSchedule) onSyncSchedule();
  };

  const draftPresentCount = currentSlotBookings.filter(
    (b) => draftAttendance[b.id] === "present"
  ).length;
  const draftAbsentCount = currentSlotBookings.length - draftPresentCount;

  // Coach Profile, Certifications & Password Setup
  const needsCoachProfile = Boolean(currentCoach && !currentCoach.dob);
  const needsCoachPassword = Boolean(
    currentCoach && !needsCoachProfile && !currentCoach.passwordChanged
  );

  const [coachForm, setCoachForm] = useState({
    name: "",
    email: "",
    designation: "",
    dob: "",
    certifications: [],
  });
  const [newCert, setNewCert] = useState({ title: "", issuer: "", year: "" });
  const [savingCoachProfile, setSavingCoachProfile] = useState(false);

  const [showCoachPassModal, setShowCoachPassModal] = useState(false);
  const [coachNewPass, setCoachNewPass] = useState("");
  const [coachConfirmPass, setCoachConfirmPass] = useState("");
  const [coachPassError, setCoachPassError] = useState("");
  const [savingCoachPass, setSavingCoachPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);

  useEffect(() => {
    if (!currentCoach) return;
    setCoachForm({
      name: currentCoach.name || "",
      email: currentCoach.email || "",
      designation: currentCoach.designation || "Rifle Shooting Coach",
      dob: currentCoach.dob || "",
      certifications: Array.isArray(currentCoach.certifications)
        ? currentCoach.certifications
        : [],
    });
  }, [currentCoach]);

  const handleAddCertification = () => {
    if (!newCert.title.trim()) return;
    setCoachForm((prev) => ({
      ...prev,
      certifications: [
        ...prev.certifications,
        {
          id: Date.now().toString(),
          title: newCert.title.trim(),
          issuer: newCert.issuer.trim(),
          year: newCert.year.trim(),
        },
      ],
    }));
    setNewCert({ title: "", issuer: "", year: "" });
  };

  const handleRemoveCertification = (id) => {
    setCoachForm((prev) => ({
      ...prev,
      certifications: prev.certifications.filter((c) => c.id !== id),
    }));
  };

  const handleSaveCoachProfile = async (e) => {
    e.preventDefault();
    if (!currentCoach) return;
    setSavingCoachProfile(true);
    try {
      await onUpdateCoachProfile(currentCoach.id, coachForm);
    } finally {
      setSavingCoachProfile(false);
    }
  };

  const handleSaveCoachPassword = async (e) => {
    e.preventDefault();
    setCoachPassError("");
    if (coachNewPass.trim().length < 6) {
      setCoachPassError("Password must be at least 6 characters.");
      return;
    }
    if (coachNewPass !== coachConfirmPass) {
      setCoachPassError("Passwords do not match.");
      return;
    }
    setSavingCoachPass(true);
    try {
      const res = await onChangeCoachPassword(coachNewPass);
      // Support both boolean (true/false) and object ({ ok, error }) return values
      if (res === true || res?.ok) {
        setCoachNewPass("");
        setCoachConfirmPass("");
        setShowCoachPassModal(false);
      } else {
        setCoachPassError(res?.error || "Failed to update password.");
      }
    } catch (err) {
      setCoachPassError(err.message || "Something went wrong.");
    } finally {
      setSavingCoachPass(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Coach Top Controls */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setCoachTab("roster")}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
              coachTab === "roster"
                ? "bg-amber-500 text-slate-950"
                : "bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            <Users className="w-4 h-4" /> Shooters & Edit
          </button>
          <button
            onClick={handleSwitchToAttendance}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
              coachTab === "attendance"
                ? "bg-emerald-500 text-slate-950"
                : "bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            <ClipboardCheck className="w-4 h-4" /> Mark Attendance
          </button>
          <button
            onClick={() => setCoachTab("profile")}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
              coachTab === "profile"
                ? "bg-sky-500 text-slate-950"
                : "bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            <Award className="w-4 h-4" /> My Profile & Certs
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedBatchDays}
            onChange={(e) => setSelectedBatchDays(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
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
            className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
          >
            {SESSIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <button
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>
      </div>

      {/* TAB A: Roster & Edit Details */}
      {coachTab === "roster" && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <h3 className="font-bold text-white text-base">
            {activeBatchLabel} — {currentSlotBookings.length}/{TOTAL_SLOTS}{" "}
            Booked
          </h3>
          {currentSlotBookings.length === 0 ? (
            <p className="text-xs text-slate-400">
              No shooters booked in this batch & session yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 px-3">Slot</th>
                    <th className="py-2.5 px-3">Shooter Name</th>
                    <th className="py-2.5 px-3">Mobile</th>
                    <th className="py-2.5 px-3">Email</th>
                    <th className="py-2.5 px-3">Weapon</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {currentSlotBookings.map((b) => (
                    <tr
                      key={b.id}
                      className="border-b border-slate-800/60 hover:bg-slate-800/40"
                    >
                      <td className="py-2.5 px-3 font-mono-code font-bold text-amber-400">
                        SLOT {String(b.slot || b.lane).padStart(2, "0")}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-white">
                        {b.shooterName}
                      </td>
                      <td className="py-2.5 px-3 font-mono-code">{b.mobile}</td>
                      <td className="py-2.5 px-3 text-slate-300">
                        {b.email || "—"}
                      </td>
                      <td className="py-2.5 px-3 text-slate-400">
                        {b.rifleNumber}
                      </td>
                      <td className="py-2.5 px-3 text-right space-x-2">
                        <button
                          onClick={() => openEditModal(b)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-500/20 text-sky-300 hover:bg-sky-500/30"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button
                          onClick={() => setRemoveTarget(b)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-500/20 text-rose-300 hover:bg-rose-500/30"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB B: Mark Attendance (Draft + Save Button with Confirmation) */}
      {coachTab === "attendance" && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-white text-base">
                Mark Attendance — {activeBatchLabel}
              </h3>
              <p className="text-xs text-slate-400">{activeSessionLabel}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs text-slate-400 font-semibold">
                Date:
              </label>
              <input
                type="date"
                value={attendanceDate}
                onChange={handleDateChange}
                className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-1.5 text-xs text-white"
              />
              {currentSlotBookings.length > 0 && (
                <button
                  onClick={() =>
                    onMarkSessionHoliday(currentSlotBookings, !isSessionHoliday)
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                    isSessionHoliday
                      ? "bg-amber-500 text-slate-950 border-amber-400"
                      : "bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/40 text-amber-300"
                  }`}
                >
                  <CalendarOff className="w-3.5 h-3.5" />
                  {isSessionHoliday ? "Holiday Marked (Undo)" : "Mark Holiday"}
                </button>
              )}
            </div>
          </div>

          {isSessionHoliday && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-center gap-2">
              <CalendarOff className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                This session ({activeSessionLabel}) is marked as a{" "}
                <strong>Holiday</strong> on {attendanceDate}. All shooters in
                this batch see Holiday on their dashboard.
              </span>
            </div>
          )}

          {currentSlotBookings.length === 0 ? (
            <p className="text-xs text-slate-400">
              No shooters booked in this session to mark attendance.
            </p>
          ) : (
            <>
              <div className="space-y-2.5">
                {currentSlotBookings.map((b) => {
                  const isHoliday =
                    allAttendance[attendanceDate]?.[b.id] === "holiday";
                  const isPresent = draftAttendance[b.id] === "present";

                  return (
                    <div
                      key={b.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-950 border border-slate-800"
                    >
                      <div>
                        <div className="text-sm font-bold text-white">
                          {b.shooterName}{" "}
                          <span className="text-xs font-mono-code text-amber-400 ml-1">
                            (Slot {String(b.slot || b.lane).padStart(2, "0")})
                          </span>
                        </div>
                        <div className="text-xs text-slate-400">
                          {b.mobile} • {b.rifleNumber}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {isHoliday ? (
                          <span className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            HOLIDAY
                          </span>
                        ) : (
                          <button
                            onClick={() => handleTogglePresentDraft(b.id)}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 transition ${
                              isPresent
                                ? "bg-emerald-500 text-slate-950"
                                : "bg-slate-800 text-slate-300 hover:bg-emerald-500/20 hover:text-emerald-300"
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />{" "}
                            {isPresent ? "Present" : "Mark Present"}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Save Attendance Bar at Bottom */}
              {!isSessionHoliday && (
                <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-400">
                    Present:{" "}
                    <span className="font-bold text-emerald-400">
                      {draftPresentCount}
                    </span>{" "}
                    • Absent:{" "}
                    <span className="font-bold text-rose-400">
                      {draftAbsentCount}
                    </span>
                    {hasUnsavedChanges && (
                      <span className="ml-2 text-amber-400 font-semibold">
                        (Unsaved changes)
                      </span>
                    )}
                  </div>
                  <button
                    onClick={() => setShowSaveConfirm(true)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition shadow-lg shadow-emerald-500/20"
                  >
                    <Save className="w-4 h-4" /> Save Attendance
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB C: Coach Profile & Certifications */}
      {coachTab === "profile" && currentCoach && (
        <form
          onSubmit={handleSaveCoachProfile}
          className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <h3 className="font-bold text-white text-base">
                My Coach Profile & Certifications
              </h3>
              <p className="text-xs text-slate-400">
                Mobile:{" "}
                <span className="font-mono-code text-white">
                  {currentCoach.mobile}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setCoachPassError("");
                setShowCoachPassModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-bold"
            >
              <Lock className="w-3.5 h-3.5" /> Change Password
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block text-slate-400 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={coachForm.name}
                onChange={(e) =>
                  setCoachForm({ ...coachForm, name: e.target.value })
                }
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Email ID</label>
              <input
                type="email"
                value={coachForm.email}
                onChange={(e) =>
                  setCoachForm({ ...coachForm, email: e.target.value })
                }
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Designation</label>
              <input
                type="text"
                value={coachForm.designation}
                onChange={(e) =>
                  setCoachForm({ ...coachForm, designation: e.target.value })
                }
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-slate-400 mb-1">Date of Birth</label>
              <input
                type="date"
                required
                value={coachForm.dob}
                onChange={(e) =>
                  setCoachForm({ ...coachForm, dob: e.target.value })
                }
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>
          </div>

          {/* Certifications Section */}
          <div className="pt-3 border-t border-slate-800 space-y-3">
            <h4 className="font-bold text-white text-sm flex items-center gap-2">
              <Award className="w-4 h-4 text-sky-400" /> Certifications
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
              <input
                type="text"
                placeholder="Certificate Name (e.g. SAI NSNIS Shooting)"
                value={newCert.title}
                onChange={(e) =>
                  setNewCert({ ...newCert, title: e.target.value })
                }
                className="sm:col-span-5 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                placeholder="Issued By (e.g. SAI / ISSF / NPTEL)"
                value={newCert.issuer}
                onChange={(e) =>
                  setNewCert({ ...newCert, issuer: e.target.value })
                }
                className="sm:col-span-4 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              />
              <input
                type="text"
                placeholder="Year"
                value={newCert.year}
                onChange={(e) =>
                  setNewCert({ ...newCert, year: e.target.value })
                }
                className="sm:col-span-2 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              />
              <button
                type="button"
                onClick={handleAddCertification}
                className="sm:col-span-1 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs flex items-center justify-center"
                title="Add Certification"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {coachForm.certifications.length === 0 ? (
              <p className="text-xs text-slate-500">
                No certifications added yet. Add one above and click Save
                Profile.
              </p>
            ) : (
              <div className="space-y-2">
                {coachForm.certifications.map((cert) => (
                  <div
                    key={cert.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs"
                  >
                    <div>
                      <div className="font-bold text-white">{cert.title}</div>
                      <div className="text-slate-400">
                        {cert.issuer || "Issuer not specified"}
                        {cert.year ? ` • ${cert.year}` : ""}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveCertification(cert.id)}
                      className="p-1.5 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500/30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingCoachProfile}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
            >
              <Save className="w-4 h-4" />
              {savingCoachProfile
                ? "Saving..."
                : "Save Profile & Certifications"}
            </button>
          </div>
        </form>
      )}

      {/* SAVE ATTENDANCE CONFIRMATION MODAL */}
      {showSaveConfirm && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-white text-base">
                Confirm Attendance Save
              </h3>
              <button
                type="button"
                disabled={savingAttendance}
                onClick={() => setShowSaveConfirm(false)}
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="text-xs text-slate-300 space-y-2 bg-slate-950 p-4 rounded-xl border border-slate-800">
              <div className="flex justify-between">
                <span className="text-slate-400">Date:</span>
                <span className="font-mono-code font-bold text-white">
                  {attendanceDate}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Batch:</span>
                <span className="text-white">{activeBatchLabel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Session:</span>
                <span className="text-white text-right">
                  {activeSessionLabel}
                </span>
              </div>
              <div className="border-t border-slate-800 pt-2 mt-2 flex justify-between">
                <span className="text-emerald-400 font-bold">
                  Present: {draftPresentCount}
                </span>
                <span className="text-rose-400 font-bold">
                  Absent: {draftAbsentCount}
                </span>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={savingAttendance}
                onClick={() => setShowSaveConfirm(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingAttendance}
                onClick={handleConfirmSaveAttendance}
                className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs"
              >
                {savingAttendance ? "Saving..." : "Confirm & Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5-SECOND REMOVE CONFIRMATION MODAL */}
      {removeTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-rose-500/40 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-bold text-white text-base border-b border-slate-800 pb-3">
              Confirm Remove Shooter
            </h3>
            <p className="text-xs text-slate-300">
              Are you sure you want to remove{" "}
              <strong className="text-white">
                {removeTarget.shooterName}
              </strong>{" "}
              from Slot{" "}
              {String(removeTarget.slot || removeTarget.lane).padStart(2, "0")}?
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setRemoveTarget(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={removeCountdown > 0}
                onClick={async () => {
                  await onDeleteBooking(removeTarget);
                  setRemoveTarget(null);
                }}
                className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition ${
                  removeCountdown > 0
                    ? "bg-rose-500/30 text-rose-200 cursor-not-allowed"
                    : "bg-rose-600 hover:bg-rose-500 text-white"
                }`}
              >
                {removeCountdown > 0
                  ? `Confirm after ${removeCountdown} sec..`
                  : "Confirm Remove"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT SHOOTER MODAL */}
      {editingBooking && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitEdit}
            className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-white text-base">
                Edit Shooter Details
              </h3>
              <button type="button" onClick={() => setEditingBooking(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={editForm.shooterName}
                  onChange={(e) =>
                    setEditForm({ ...editForm, shooterName: e.target.value })
                  }
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={editForm.mobile}
                  onChange={(e) =>
                    setEditForm({
                      ...editForm,
                      mobile: e.target.value.replace(/\D/g, ""),
                    })
                  }
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm font-mono-code text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Email ID</label>
                <input
                  type="email"
                  required
                  value={editForm.email}
                  onChange={(e) =>
                    setEditForm({ ...editForm, email: e.target.value })
                  }
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Category</label>
                <select
                  value={editForm.category}
                  onChange={(e) =>
                    setEditForm({ ...editForm, category: e.target.value })
                  }
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-400 mb-1">
                  Weapon / Rifle
                </label>
                <input
                  type="text"
                  value={editForm.rifleNumber}
                  onChange={(e) =>
                    setEditForm({ ...editForm, rifleNumber: e.target.value })
                  }
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white"
                />
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingBooking(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* FIRST LOGIN STEP 1: Coach DOB Popup */}
      {needsCoachProfile && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveCoachProfile}
            className="bg-slate-900 border border-sky-500/40 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center gap-2 text-sky-400 border-b border-slate-800 pb-3">
              <UserCheck className="w-5 h-5" />
              <h3 className="font-bold text-white text-base">
                Complete Your Coach Profile
              </h3>
            </div>
            <p className="text-xs text-slate-300">
              Please add your Date of Birth to finish setting up your profile.
            </p>
            <input
              type="date"
              required
              value={coachForm.dob}
              onChange={(e) =>
                setCoachForm({ ...coachForm, dob: e.target.value })
              }
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
            />
            <button
              type="submit"
              disabled={savingCoachProfile}
              className="w-full py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs"
            >
              {savingCoachProfile ? "Saving..." : "Save & Continue"}
            </button>
          </form>
        </div>
      )}

      {/* FIRST LOGIN STEP 2 / MANUAL: Coach Set New Password */}
      {(needsCoachPassword || showCoachPassModal) && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveCoachPassword}
            className="bg-slate-900 border border-amber-500/40 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-amber-400">
                <Lock className="w-5 h-5" />
                <h3 className="font-bold text-white text-base">
                  {needsCoachPassword
                    ? "Set Your New Password"
                    : "Change Password"}
                </h3>
              </div>
              {!needsCoachPassword && (
                <button
                  type="button"
                  onClick={() => setShowCoachPassModal(false)}
                >
                  <X className="w-5 h-5 text-slate-400" />
                </button>
              )}
            </div>
            <p className="text-xs text-slate-300">
              Enter a new password (minimum 6 characters) for future logins.
            </p>
            {coachPassError && (
              <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/40 text-rose-200 text-xs">
                {coachPassError}
              </div>
            )}
            <div className="space-y-3 text-xs">
              <div className="relative">
                <input
                  type={showNewPass ? "text" : "password"}
                  required
                  placeholder="New Password (min 6 chars)"
                  value={coachNewPass}
                  onChange={(e) => setCoachNewPass(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-3.5 pr-10 py-2.5 text-sm text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPass((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  aria-label={showNewPass ? "Hide password" : "Show password"}
                >
                  {showNewPass ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>

              <div className="relative">
                <input
                  type={showConfirmPass ? "text" : "password"}
                  required
                  placeholder="Confirm New Password"
                  value={coachConfirmPass}
                  onChange={(e) => setCoachConfirmPass(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-3.5 pr-10 py-2.5 text-sm text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPass((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  aria-label={
                    showConfirmPass ? "Hide confirm password" : "Show confirm password"
                  }
                >
                  {showConfirmPass ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={savingCoachPass}
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
            >
              {savingCoachPass ? "Saving..." : "Save New Password"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}