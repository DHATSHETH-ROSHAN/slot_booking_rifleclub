import React, { useState } from "react";
import { CalendarDays, Clock } from "lucide-react";
import {
  TOTAL_SLOTS,
  BATCH_DAYS,
  SESSIONS,
  CATEGORIES,
} from "../constants";

export default function BookingPage({
  selectedBatchDays,
  setSelectedBatchDays,
  selectedSession,
  setSelectedSession,
  selectedSlot,
  setSelectedSlot,
  currentSlotBookings,
  loadingBookings,
  allBookings,
  onConfirmBooking,
  setErrorMsg,
}) {
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [rifleNumber, setRifleNumber] = useState("");
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [modalConfirmed, setModalConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const activeBatchLabel =
    BATCH_DAYS.find((d) => d.id === selectedBatchDays)?.label || "";
  const availableCount = TOTAL_SLOTS - currentSlotBookings.length;

  const getSlotBooking = (slotNum) =>
    currentSlotBookings.find((b) => (b.slot || b.lane) === slotNum);

  const handleSlotClick = (slotNum) => {
    setErrorMsg("");
    const existing = getSlotBooking(slotNum);
    if (existing) {
      setErrorMsg(
        `Slot ${String(slotNum).padStart(2, "0")} is already booked by ${
          existing.shooterName.split(" ")[0]
        }. Pick a green slot.`
      );
      return;
    }
    setSelectedSlot(slotNum === selectedSlot ? null : slotNum);
  };

  const handleOpenPreview = (e) => {
    e.preventDefault();
    setErrorMsg("");
    const cleanMobile = mobile.replace(/\D/g, "");
    const cleanEmail = email.trim().toLowerCase();

    if (!selectedSlot)
      return setErrorMsg("Please select an available green slot first.");
    if (fullName.trim().length < 2)
      return setErrorMsg("Please enter your full name.");
    if (!/^[6-9]\d{9}$/.test(cleanMobile))
      return setErrorMsg("Please enter a valid 10-digit Indian mobile number.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail))
      return setErrorMsg("Please enter a valid Email ID.");
    if (allBookings.some((b) => b.mobile === cleanMobile)) {
      return setErrorMsg(
        `Mobile number ${cleanMobile} is already registered. Only 1 slot per shooter is allowed.`
      );
    }

    setModalConfirmed(false);
    setShowConfirmModal(true);
  };

  const handleFinalSubmit = async () => {
    if (!modalConfirmed) return;
    setSubmitting(true);
    const ok = await onConfirmBooking({
      fullName: fullName.trim(),
      mobile: mobile.replace(/\D/g, ""),
      email: email.trim().toLowerCase(),
      category,
      rifleNumber: rifleNumber.trim() || "Club Rifle",
    });
    setSubmitting(false);
    setShowConfirmModal(false);
    if (ok) {
      setFullName("");
      setMobile("");
      setEmail("");
      setCategory(CATEGORIES[0]);
      setRifleNumber("");
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-900/70 border border-slate-800 p-4 rounded-2xl">
        <div>
          <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            <CalendarDays className="w-3.5 h-3.5 text-emerald-400" /> Practice
            Days Batch
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {BATCH_DAYS.map((batch) => (
              <button
                key={batch.id}
                type="button"
                onClick={() => {
                  setSelectedBatchDays(batch.id);
                  setSelectedSlot(null);
                }}
                className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold transition text-left ${
                  selectedBatchDays === batch.id
                    ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                    : "bg-slate-950 border-slate-700 text-slate-300"
                }`}
              >
                {batch.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            <Clock className="w-3.5 h-3.5 text-emerald-400" /> Batch Timing
            Session
          </label>
          <select
            value={selectedSession}
            onChange={(e) => {
              setSelectedSession(e.target.value);
              setSelectedSlot(null);
            }}
            className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
          >
            {SESSIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-slate-900/70 border border-slate-800 rounded-2xl p-5">
          <h2 className="font-bold text-white text-base mb-4">
            Slots Available ({availableCount}/{TOTAL_SLOTS} Open)
          </h2>
          {loadingBookings ? (
            <p className="text-sm text-slate-400 py-12 text-center">
              Loading...
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              {Array.from({ length: TOTAL_SLOTS }, (_, idx) => {
                const slotNum = idx + 1;
                const booked = getSlotBooking(slotNum);
                const isSelected = selectedSlot === slotNum;
                let style =
                  "bg-emerald-500/10 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/20";
                if (booked)
                  style =
                    "bg-rose-500/10 border-rose-500/40 text-rose-300 opacity-80 cursor-not-allowed";
                else if (isSelected)
                  style =
                    "bg-amber-500 border-amber-300 text-slate-950 font-bold";

                return (
                  <button
                    key={slotNum}
                    type="button"
                    onClick={() => handleSlotClick(slotNum)}
                    className={`p-3.5 rounded-xl border min-h-[80px] transition ${style}`}
                  >
                    <div className="font-mono-code text-sm font-bold">
                      SLOT {String(slotNum).padStart(2, "0")}
                    </div>
                    <div className="text-[11px] mt-1 truncate">
                      {booked
                        ? booked.shooterName.split(" ")[0]
                        : isSelected
                        ? "SELECTED"
                        : "AVAILABLE"}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-slate-900/70 border border-slate-800 rounded-2xl p-5">
          <h2 className="font-bold text-white text-base mb-3">
            Shooter Registration
          </h2>
          <form onSubmit={handleOpenPreview} className="space-y-3.5">
            <input
              type="text"
              required
              placeholder="Shooter Full Name *"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
            />
            <input
              type="tel"
              required
              maxLength={10}
              placeholder="10-digit Mobile Number *"
              value={mobile}
              onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm font-mono-code text-white"
            />
            <input
              type="email"
              required
              placeholder="Email ID *"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
            />
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <input
              type="text"
              placeholder="Rifle / Pistol Serial or Club Weapon No. (Optional)"
              value={rifleNumber}
              onChange={(e) => setRifleNumber(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
            />
            <button
              type="submit"
              disabled={!selectedSlot}
              className="w-full py-3 rounded-xl font-bold text-sm bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 transition"
            >
              {selectedSlot
                ? `Preview & Confirm Slot ${String(selectedSlot).padStart(
                    2,
                    "0"
                  )}`
                : "Select an Available Slot"}
            </button>
          </form>
        </div>
      </div>

      {/* CONFIRM MODAL */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-white">
              Confirm Slot Booking
            </h3>
            <div className="text-xs text-slate-300 space-y-1.5 bg-slate-950 p-4 rounded-xl border border-slate-800">
              <div>
                <strong>Name:</strong> {fullName}
              </div>
              <div>
                <strong>Mobile:</strong> {mobile}
              </div>
              <div>
                <strong>Email:</strong> {email}
              </div>
              <div>
                <strong>Category:</strong> {category}
              </div>
              <div>
                <strong>Batch:</strong> {activeBatchLabel}
              </div>
              <div>
                <strong>Slot:</strong> SLOT{" "}
                {String(selectedSlot).padStart(2, "0")}
              </div>
            </div>
            <label className="flex items-start gap-2 text-xs text-amber-200 cursor-pointer">
              <input
                type="checkbox"
                checked={modalConfirmed}
                onChange={(e) => setModalConfirmed(e.target.checked)}
                className="mt-0.5 accent-amber-500"
              />
              <span>
                I confirm my details are accurate and understand slots cannot be
                transferred.
              </span>
            </label>
            <div className="flex gap-2">
              <button
                onClick={() => setShowConfirmModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                disabled={!modalConfirmed || submitting}
                onClick={handleFinalSubmit}
                className="flex-1 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs disabled:opacity-50"
              >
                {submitting ? "Booking..." : "Confirm & Book"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}