import React, { useState, useMemo } from "react";
import {
  CheckCircle2,
  FileDown,
  ClipboardCheck,
  ChevronLeft,
  ChevronRight,
  Lock,
  UserCheck,
  X,
} from "lucide-react";

export default function ShooterDashboard({
  shooter,
  attendanceStats,
  onDownloadPassPdf,
  onUpdateProfile,
  onChangePassword,
}) {
  const [viewDate, setViewDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  // Popup triggers: only show on first login when fields are missing
  const needsProfile = !shooter.dob || !shooter.membershipId;
  const needsPassword = !needsProfile && !shooter.customPassword;

  const [dobInput, setDobInput] = useState(shooter.dob || "");
  const [membershipInput, setMembershipInput] = useState(
    shooter.membershipId || ""
  );
  const [savingProfile, setSavingProfile] = useState(false);

  const [showManualPasswordModal, setShowManualPasswordModal] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!dobInput || !membershipInput.trim()) return;
    setSavingProfile(true);
    await onUpdateProfile(shooter.id, dobInput, membershipInput);
    setSavingProfile(false);
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    setPasswordError("");
    if (newPassword.trim().length < 4) {
      setPasswordError("Password must be at least 4 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match.");
      return;
    }
    setSavingPassword(true);
    const ok = await onChangePassword(shooter.id, newPassword);
    setSavingPassword(false);
    if (ok) {
      setNewPassword("");
      setConfirmPassword("");
      setShowManualPasswordModal(false);
    }
  };

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const monthLabel = viewDate.toLocaleString("en-US", {
    month: "long",
    year: "numeric",
  });

  const batchWeekdays = useMemo(() => {
    if (shooter.batchDaysId === "wed_fri") return [3, 5];
    return [2, 4];
  }, [shooter.batchDaysId]);

  const statusByDate = useMemo(() => {
    const map = {};
    (attendanceStats?.entries || []).forEach((e) => {
      map[e.date] = e.status;
    });
    return map;
  }, [attendanceStats]);

  const todayStr = useMemo(() => {
    return new Date().toLocaleString("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  }, []);

  const { cells, counts } = useMemo(() => {
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const list = [];
    for (let i = 0; i < firstDayOfWeek; i++) {
      list.push({ empty: true, key: `empty-${i}` });
    }

    let present = 0;
    let absent = 0;
    let holiday = 0;
    let noSession = 0;

    for (let day = 1; day <= daysInMonth; day++) {
      const mm = String(month + 1).padStart(2, "0");
      const dd = String(day).padStart(2, "0");
      const dateStr = `${year}-${mm}-${dd}`;
      const dow = new Date(year, month, day).getDay();
      const isBatchDay = batchWeekdays.includes(dow);
      const recorded = statusByDate[dateStr];

      let status = "no_session";
      let label = isBatchDay ? "Upcoming Session" : "No Session";

      if (recorded === "present") {
        status = "present";
        label = "Present";
        present++;
      } else if (recorded === "holiday") {
        status = "holiday";
        label = "Holiday";
        holiday++;
      } else if (recorded === "absent") {
        status = "absent";
        label = "Absent";
        absent++;
      } else if (isBatchDay && dateStr <= todayStr) {
        status = "absent";
        label = "Absent";
        absent++;
      } else {
        status = "no_session";
        noSession++;
      }

      list.push({
        empty: false,
        key: dateStr,
        day,
        dateStr,
        status,
        label,
        isToday: dateStr === todayStr,
      });
    }

    return {
      cells: list,
      counts: { present, absent, holiday, noSession },
    };
  }, [year, month, batchWeekdays, statusByDate, todayStr]);

  const getTileStyle = (status) => {
    switch (status) {
      case "present":
        return "bg-emerald-600/90 border-emerald-400/70 text-white shadow-sm shadow-emerald-900/40";
      case "absent":
        return "bg-rose-600/90 border-rose-400/70 text-white shadow-sm shadow-rose-900/40";
      case "holiday":
        return "bg-amber-500/90 border-amber-300/80 text-slate-950 shadow-sm shadow-amber-900/40";
      default:
        return "bg-slate-800/80 border-slate-700/80 text-slate-400";
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left: Shooter Pass Card */}
      <div className="lg:col-span-5 bg-slate-900/90 border border-emerald-500/40 rounded-2xl p-6 space-y-5 h-fit">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-lg font-bold text-white">
              {shooter.shooterName}
            </h2>
            <p className="text-xs text-emerald-400 font-semibold">
              SLOT {String(shooter.slot || shooter.lane).padStart(2, "0")} •{" "}
              {shooter.batchDaysLabel}
            </p>
          </div>
          <CheckCircle2 className="w-7 h-7 text-emerald-400" />
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-400">Timing</span>
            <span className="text-white text-right">{shooter.sessionLabel}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Mobile</span>
            <span className="font-mono-code text-white">{shooter.mobile}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Email</span>
            <span className="text-slate-200">{shooter.email || "—"}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Date of Birth</span>
            <span className="font-mono-code text-slate-200">
              {shooter.dob || "Not set"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Membership ID</span>
            <span className="font-mono-code text-slate-200">
              {shooter.membershipId || "Not set"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Category</span>
            <span className="text-slate-200">{shooter.category}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Weapon</span>
            <span className="text-slate-200">
              {shooter.rifleNumber || "Club Rifle"}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <button
            onClick={() => onDownloadPassPdf(shooter)}
            className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition"
          >
            <FileDown className="w-4 h-4" /> Download PDF Pass
          </button>
          <button
            onClick={() => {
              setPasswordError("");
              setShowManualPasswordModal(true);
            }}
            className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs flex items-center justify-center gap-2 transition"
          >
            <Lock className="w-3.5 h-3.5" /> Change Password
          </button>
        </div>
      </div>

      {/* Right: Visual Monthly Attendance Grid */}
      <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-emerald-400" /> My
              Attendance
            </h2>
            <p className="text-xs text-slate-400">
              Batch days:{" "}
              <span className="text-slate-200 font-medium">
                {shooter.batchDaysLabel}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-xl px-2 py-1">
            <button
              type="button"
              onClick={() => setViewDate(new Date(year, month - 1, 1))}
              className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-bold text-white min-w-[110px] text-center">
              {monthLabel}
            </span>
            <button
              type="button"
              onClick={() => setViewDate(new Date(year, month + 1, 1))}
              className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-2 text-center">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <div
              key={d}
              className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 pb-1"
            >
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-2">
          {cells.map((cell) => {
            if (cell.empty) {
              return <div key={cell.key} className="aspect-square" />;
            }

            return (
              <div
                key={cell.key}
                title={`${cell.dateStr} — ${cell.label}`}
                className={`aspect-square rounded-xl border flex flex-col items-center justify-center font-mono-code font-bold text-xs sm:text-sm select-none transition hover:scale-105 ${getTileStyle(
                  cell.status
                )} ${
                  cell.isToday
                    ? "ring-2 ring-white ring-offset-2 ring-offset-slate-900"
                    : ""
                }`}
              >
                <span>{cell.day}</span>
              </div>
            );
          })}
        </div>

        <div className="pt-3 border-t border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-xl bg-emerald-600/90 border border-emerald-400/50 py-2.5 px-3 text-center text-xs font-bold text-white">
            Present: {counts.present}
          </div>
          <div className="rounded-xl bg-rose-600/90 border border-rose-400/50 py-2.5 px-3 text-center text-xs font-bold text-white">
            Absent: {counts.absent}
          </div>
          <div className="rounded-xl bg-amber-500/90 border border-amber-300/60 py-2.5 px-3 text-center text-xs font-bold text-slate-950">
            Holiday: {counts.holiday}
          </div>
          <div className="rounded-xl bg-slate-800 border border-slate-700 py-2.5 px-3 text-center text-xs font-bold text-slate-300">
            No Session: {counts.noSession}
          </div>
        </div>
      </div>

      {/* STEP 1 MODAL: Prompt for Date of Birth & Membership ID */}
      {needsProfile && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProfile}
            className="bg-slate-900 border border-emerald-500/40 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center gap-2.5 text-emerald-400 border-b border-slate-800 pb-3">
              <UserCheck className="w-5 h-5" />
              <h3 className="font-bold text-white text-base">
                Complete Your Profile
              </h3>
            </div>
            <p className="text-xs text-slate-300">
              Please update your Date of Birth and Club Membership ID to
              continue.
            </p>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">
                  Date of Birth *
                </label>
                <input
                  type="date"
                  required
                  value={dobInput}
                  onChange={(e) => setDobInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">
                  Membership ID *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter your Membership ID"
                  value={membershipInput}
                  onChange={(e) => setMembershipInput(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition"
            >
              {savingProfile ? "Saving..." : "Save Details & Continue"}
            </button>
          </form>
        </div>
      )}

      {/* STEP 2 MODAL: Prompt to Set / Change Password */}
      {(needsPassword || showManualPasswordModal) && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSavePassword}
            className="bg-slate-900 border border-amber-500/40 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-amber-400">
                <Lock className="w-5 h-5" />
                <h3 className="font-bold text-white text-base">
                  {needsPassword ? "Set Your New Password" : "Change Password"}
                </h3>
              </div>
              {!needsPassword && (
                <button
                  type="button"
                  onClick={() => setShowManualPasswordModal(false)}
                >
                  <X className="w-5 h-5 text-slate-400" />
                </button>
              )}
            </div>
            <p className="text-xs text-slate-300">
              {needsPassword
                ? "Your profile is updated! Please set a new personal password for future logins."
                : "Enter a new password (at least 4 characters)."}
            </p>
            {passwordError && (
              <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/40 text-rose-200 text-xs">
                {passwordError}
              </div>
            )}
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">
                  New Password *
                </label>
                <input
                  type="password"
                  required
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">
                  Confirm New Password *
                </label>
                <input
                  type="password"
                  required
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingPassword}
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition"
            >
              {savingPassword ? "Saving..." : "Save New Password"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}