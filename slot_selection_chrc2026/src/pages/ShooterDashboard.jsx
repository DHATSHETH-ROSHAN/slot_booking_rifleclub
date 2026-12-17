import React, { useState, useMemo } from "react";
import {
  CheckCircle2,
  FileDown,
  ClipboardCheck,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

export default function ShooterDashboard({
  shooter,
  attendanceStats,
  onDownloadPassPdf,
}) {
  // Month state for the calendar grid (defaults to current month)
  const [viewDate, setViewDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth(); // 0-indexed (0 = Jan, 11 = Dec)

  const monthLabel = viewDate.toLocaleString("en-US", {
    month: "long",
    year: "numeric",
  });

  // Determine which weekdays belong to this shooter's batch
  // JavaScript getDay(): 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
  const batchWeekdays = useMemo(() => {
    if (shooter.batchDaysId === "wed_fri") return [3, 5];
    return [2, 4]; // default tue_thu
  }, [shooter.batchDaysId]);

  // Map attendance entries by YYYY-MM-DD for quick lookup
  const statusByDate = useMemo(() => {
    const map = {};
    (attendanceStats?.entries || []).forEach((e) => {
      map[e.date] = e.status;
    });
    return map;
  }, [attendanceStats]);

  // Today's date string in IST (YYYY-MM-DD)
  const todayStr = useMemo(() => {
    return new Date().toLocaleString("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
  }, []);

  // Build calendar cells for the selected month
  const { cells, counts } = useMemo(() => {
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const list = [];
    // Leading empty slots to align day 1 under the right weekday column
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

      let status = "no_session"; // gray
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
        // Past/today batch day with no Present mark -> automatically Absent
        status = "absent";
        label = "Absent";
        absent++;
      } else {
        // Non-batch day or future batch day -> gray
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

  const handlePrevMonth = () => {
    setViewDate(new Date(year, month - 1, 1));
  };

  const handleNextMonth = () => {
    setViewDate(new Date(year, month + 1, 1));
  };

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

        <button
          onClick={() => onDownloadPassPdf(shooter)}
          className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition"
        >
          <FileDown className="w-4 h-4" /> Download PDF Pass
        </button>
      </div>

      {/* Right: Visual Monthly Attendance Grid */}
      <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-5">
        {/* Header + Month Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-emerald-400" /> My
              Attendance
            </h2>
            <p className="text-xs text-slate-400">
              Batch days: <span className="text-slate-200 font-medium">{shooter.batchDaysLabel}</span>
            </p>
          </div>

          <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-xl px-2 py-1">
            <button
              type="button"
              onClick={handlePrevMonth}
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
              onClick={handleNextMonth}
              className="p-1.5 rounded-lg text-slate-300 hover:bg-slate-800 hover:text-white transition"
              aria-label="Next month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Weekday Header Row */}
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

        {/* Square Date Tiles */}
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
                )} ${cell.isToday ? "ring-2 ring-white ring-offset-2 ring-offset-slate-900" : ""}`}
              >
                <span>{cell.day}</span>
              </div>
            );
          })}
        </div>

        {/* Summary Color Badges (matching your sample layout) */}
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
    </div>
  );
}