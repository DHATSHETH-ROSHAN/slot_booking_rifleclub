import React, { useState, useEffect } from "react";
import {
  ShieldCheck,
  Users,
  UserPlus,
  Trash2,
  Eye,
  X,
  FileDown,
  AlertTriangle,
  Search,
} from "lucide-react";
import { BATCH_DAYS, SESSIONS, CATEGORIES } from "../constants";

export default function AdminDashboard({
  allBookings,
  allCoaches,
  onAddCoach,
  onDeleteCoach,
  onAddShooter,
  onDeleteBooking,
  onDownloadPassPdf,
}) {
  const [adminTab, setAdminTab] = useState("shooters"); // "shooters" | "coaches"
  const [selectedPerson, setSelectedPerson] = useState(null); // { role: "shooter"|"coach", data }

  // Add Coach Modal
  const [showAddCoach, setShowAddCoach] = useState(false);
  const [coachForm, setCoachForm] = useState({
    name: "",
    mobile: "",
    email: "",
    designation: "Rifle Shooting Coach",
  });

  const [searchQuery, setSearchQuery] = useState("");

  const q = searchQuery.trim().toLowerCase();

  const filteredBookings = allBookings.filter((b) => {
    if (!q) return true;
    const slotText = `slot ${String(b.slot || b.lane).padStart(2, "0")}`;
    return (
      (b.shooterName || "").toLowerCase().includes(q) ||
      (b.mobile || "").toLowerCase().includes(q) ||
      (b.email || "").toLowerCase().includes(q) ||
      (b.batchDaysLabel || "").toLowerCase().includes(q) ||
      (b.category || "").toLowerCase().includes(q) ||
      (b.rifleNumber || "").toLowerCase().includes(q) ||
      slotText.includes(q)
    );
  });

  const filteredCoaches = allCoaches.filter((c) => {
    if (!q) return true;
    return (
      (c.name || "").toLowerCase().includes(q) ||
      (c.mobile || "").toLowerCase().includes(q) ||
      (c.email || "").toLowerCase().includes(q) ||
      (c.designation || "").toLowerCase().includes(q)
    );
  });


  // Add Shooter Modal
  const [showAddShooter, setShowAddShooter] = useState(false);
  const [shooterForm, setShooterForm] = useState({
    shooterName: "",
    mobile: "",
    email: "",
    batchDaysId: BATCH_DAYS[0].id,
    sessionId: SESSIONS[0].id,
    slot: "1",
    category: CATEGORIES[0],
    rifleNumber: "Club Rifle",
  });

  // 5-second delayed Remove confirmation
  const [removeTarget, setRemoveTarget] = useState(null); // { type: "shooter"|"coach", item }
  const [countdown, setCountdown] = useState(5);

  useEffect(() => {
    if (!removeTarget) return;
    setCountdown(5);
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [removeTarget]);

  const handleConfirmRemove = async () => {
    if (!removeTarget || countdown > 0) return;
    if (removeTarget.type === "shooter") {
      await onDeleteBooking(removeTarget.item);
    } else {
      await onDeleteCoach(removeTarget.item);
    }
    setRemoveTarget(null);
  };

  const handleSubmitCoach = async (e) => {
    e.preventDefault();
    const ok = await onAddCoach(coachForm);
    if (ok) {
      setCoachForm({
        name: "",
        mobile: "",
        email: "",
        designation: "Rifle Shooting Coach",
      });
      setShowAddCoach(false);
    }
  };

  const handleSubmitShooter = async (e) => {
    e.preventDefault();
    const ok = await onAddShooter(shooterForm);
    if (ok) {
      setShooterForm({
        shooterName: "",
        mobile: "",
        email: "",
        batchDaysId: BATCH_DAYS[0].id,
        sessionId: SESSIONS[0].id,
        slot: "1",
        category: CATEGORIES[0],
        rifleNumber: "Club Rifle",
      });
      setShowAddShooter(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Admin Top Bar */}
      <div className="bg-slate-900 border border-amber-500/30 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-400">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">Admin Panel</h2>
            <p className="text-[11px] text-slate-400">
              Manage all Shooters ({allBookings.length}) & Coaches ({allCoaches.length})
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setAdminTab("shooters")}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
              adminTab === "shooters"
                ? "bg-emerald-500 text-slate-950"
                : "bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            <Users className="w-4 h-4" /> Shooters ({allBookings.length})
          </button>
          <button
            onClick={() => setAdminTab("coaches")}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
              adminTab === "coaches"
                ? "bg-amber-500 text-slate-950"
                : "bg-slate-800 text-slate-300 hover:bg-slate-700"
            }`}
          >
            <ShieldCheck className="w-4 h-4" /> Coaches ({allCoaches.length})
          </button>
          {adminTab === "shooters" ? (
            <button
              onClick={() => setShowAddShooter(true)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-sky-500 hover:bg-sky-400 text-slate-950 flex items-center gap-1.5 transition"
            >
              <UserPlus className="w-4 h-4" /> Add Shooter
            </button>
          ) : (
            <button
              onClick={() => setShowAddCoach(true)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-sky-500 hover:bg-sky-400 text-slate-950 flex items-center gap-1.5 transition"
            >
              <UserPlus className="w-4 h-4" /> Add Coach
            </button>
          )}
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={
            adminTab === "shooters"
              ? "Search shooters by name, mobile, email, batch, category, or slot..."
              : "Search coaches by name, mobile, email, or designation..."
          }
          className="w-full bg-slate-900 border border-slate-800 focus:border-emerald-500 rounded-xl pl-10 pr-10 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none transition"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
            aria-label="Clear search"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* SHOOTERS LIST */}
      {/* SHOOTERS LIST */}
      {adminTab === "shooters" && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-white text-base">
              All Registered Shooters
            </h3>
            {searchQuery && (
              <span className="text-xs text-slate-400">
                Showing {filteredBookings.length} of {allBookings.length}
              </span>
            )}
          </div>
          {filteredBookings.length === 0 ? (
            <p className="text-xs text-slate-400">
              {searchQuery
                ? `No shooters match "${searchQuery}".`
                : "No shooters registered yet."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 px-3">Slot</th>
                    <th className="py-2.5 px-3">Name</th>
                    <th className="py-2.5 px-3">Mobile</th>
                    <th className="py-2.5 px-3">Batch</th>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBookings.map((b) => (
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
                        {b.batchDaysLabel}
                      </td>
                      <td className="py-2.5 px-3 text-slate-400">{b.category}</td>
                      <td className="py-2.5 px-3 text-right space-x-2">
                        <button
                          onClick={() =>
                            setSelectedPerson({ role: "shooter", data: b })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
                        >
                          <Eye className="w-3.5 h-3.5" /> Details
                        </button>
                        <button
                          onClick={() =>
                            setRemoveTarget({ type: "shooter", item: b })
                          }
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

      {/* COACHES LIST */}
      {adminTab === "coaches" && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-white text-base">
              All Registered Coaches
            </h3>
            {searchQuery && (
              <span className="text-xs text-slate-400">
                Showing {filteredCoaches.length} of {allCoaches.length}
              </span>
            )}
          </div>
          {filteredCoaches.length === 0 ? (
            <p className="text-xs text-slate-400">
              {searchQuery
                ? `No coaches match "${searchQuery}".`
                : 'No coaches added yet. Click "Add Coach" above to add one.'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2.5 px-3">Coach Name</th>
                    <th className="py-2.5 px-3">Mobile</th>
                    <th className="py-2.5 px-3">Email</th>
                    <th className="py-2.5 px-3">Designation</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCoaches.map((c) => (
                    <tr
                      key={c.id}
                      className="border-b border-slate-800/60 hover:bg-slate-800/40"
                    >
                      <td className="py-2.5 px-3 font-semibold text-white">
                        {c.name}
                      </td>
                      <td className="py-2.5 px-3 font-mono-code">{c.mobile}</td>
                      <td className="py-2.5 px-3 text-slate-300">
                        {c.email || "—"}
                      </td>
                      <td className="py-2.5 px-3 text-amber-300">
                        {c.designation || "Coach"}
                      </td>
                      <td className="py-2.5 px-3 text-right space-x-2">
                        <button
                          onClick={() =>
                            setSelectedPerson({ role: "coach", data: c })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
                        >
                          <Eye className="w-3.5 h-3.5" /> Details
                        </button>
                        <button
                          onClick={() =>
                            setRemoveTarget({ type: "coach", item: c })
                          }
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

      {/* ID CARD / DETAILS MODAL */}
      {selectedPerson && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-emerald-500/40 rounded-2xl max-w-sm w-full overflow-hidden shadow-2xl">
            <div className="bg-slate-950 px-5 py-4 border-b border-emerald-500/40 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                  Chennai Rifle Club
                </p>
                <h3 className="text-base font-bold text-white">
                  {selectedPerson.role === "shooter"
                    ? "Shooter ID Card"
                    : "Coach ID Card"}
                </h3>
              </div>
              <button onClick={() => setSelectedPerson(null)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              {selectedPerson.role === "shooter" ? (
                <>
                  <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-3 text-center">
                    <div className="text-sm font-bold text-white">
                      {selectedPerson.data.shooterName}
                    </div>
                    <div className="text-emerald-400 font-mono-code font-bold mt-0.5">
                      SLOT{" "}
                      {String(
                        selectedPerson.data.slot || selectedPerson.data.lane
                      ).padStart(2, "0")}{" "}
                      • {selectedPerson.data.category}
                    </div>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Mobile</span>
                    <span className="font-mono-code text-white">
                      {selectedPerson.data.mobile}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Email</span>
                    <span className="text-slate-200">
                      {selectedPerson.data.email || "—"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Batch</span>
                    <span className="text-slate-200 text-right">
                      {selectedPerson.data.batchDaysLabel}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Timing</span>
                    <span className="text-slate-200 text-right">
                      {selectedPerson.data.sessionLabel}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Weapon</span>
                    <span className="text-slate-200">
                      {selectedPerson.data.rifleNumber || "Club Rifle"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">DOB</span>
                    <span className="text-slate-200">
                      {selectedPerson.data.dob || "Not set"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Membership ID</span>
                    <span className="text-slate-200">
                      {selectedPerson.data.membershipId || "Not set"}
                    </span>
                  </div>
                  <button
                    onClick={() => onDownloadPassPdf(selectedPerson.data)}
                    className="w-full mt-2 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2"
                  >
                    <FileDown className="w-4 h-4" /> Download PDF Pass
                  </button>
                </>
              ) : (
                <>
                  <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 text-center">
                    <div className="text-sm font-bold text-white">
                      {selectedPerson.data.name}
                    </div>
                    <div className="text-amber-400 font-semibold mt-0.5">
                      {selectedPerson.data.designation || "Coach"}
                    </div>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Mobile</span>
                    <span className="font-mono-code text-white">
                      {selectedPerson.data.mobile}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Email</span>
                    <span className="text-slate-200">
                      {selectedPerson.data.email || "—"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Role</span>
                    <span className="text-amber-300 font-bold">COACH</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5-SECOND DELAYED REMOVE CONFIRMATION MODAL */}
      {removeTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-rose-500/40 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5 text-rose-400 border-b border-slate-800 pb-3">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="font-bold text-white text-base">Confirm Remove</h3>
            </div>
            <p className="text-xs text-slate-300">
              Are you sure you want to remove{" "}
              <strong className="text-white">
                {removeTarget.type === "shooter"
                  ? removeTarget.item.shooterName
                  : removeTarget.item.name}
              </strong>
              ? This action cannot be undone.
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
                disabled={countdown > 0}
                onClick={handleConfirmRemove}
                className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition ${
                  countdown > 0
                    ? "bg-rose-500/30 text-rose-200 cursor-not-allowed"
                    : "bg-rose-600 hover:bg-rose-500 text-white"
                }`}
              >
                {countdown > 0
                  ? `Confirm after ${countdown} sec..`
                  : "Confirm Remove"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD COACH MODAL */}
      {showAddCoach && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitCoach}
            className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-white text-base">Add New Coach</h3>
              <button type="button" onClick={() => setShowAddCoach(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <input
                type="text"
                required
                placeholder="Coach Full Name *"
                value={coachForm.name}
                onChange={(e) =>
                  setCoachForm({ ...coachForm, name: e.target.value })
                }
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
              <input
                type="tel"
                required
                maxLength={10}
                placeholder="10-digit Mobile Number *"
                value={coachForm.mobile}
                onChange={(e) =>
                  setCoachForm({
                    ...coachForm,
                    mobile: e.target.value.replace(/\D/g, ""),
                  })
                }
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm font-mono-code text-white"
              />
              <input
                type="email"
                placeholder="Email ID (Optional)"
                value={coachForm.email}
                onChange={(e) =>
                  setCoachForm({ ...coachForm, email: e.target.value })
                }
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
              <input
                type="text"
                placeholder="Designation (e.g. Rifle Shooting Coach)"
                value={coachForm.designation}
                onChange={(e) =>
                  setCoachForm({ ...coachForm, designation: e.target.value })
                }
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>
            <p className="text-[11px] text-amber-300/90">
              Note: To allow this coach to log in, also create their login in
              Firebase Authentication as{" "}
              <span className="font-mono-code">
                {coachForm.mobile || "10digit"}@chrc.admin
              </span>
              .
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowAddCoach(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs"
              >
                Add Coach
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ADD SHOOTER MODAL */}
      {showAddShooter && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitShooter}
            className="bg-slate-900 border border-slate-700 rounded-2xl max-w-md w-full p-6 space-y-3"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-white text-base">Add New Shooter</h3>
              <button type="button" onClick={() => setShowAddShooter(false)}>
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              <input
                type="text"
                required
                placeholder="Shooter Full Name *"
                value={shooterForm.shooterName}
                onChange={(e) =>
                  setShooterForm({ ...shooterForm, shooterName: e.target.value })
                }
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white"
              />
              <input
                type="tel"
                required
                maxLength={10}
                placeholder="10-digit Mobile Number *"
                value={shooterForm.mobile}
                onChange={(e) =>
                  setShooterForm({
                    ...shooterForm,
                    mobile: e.target.value.replace(/\D/g, ""),
                  })
                }
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm font-mono-code text-white"
              />
              <input
                type="email"
                required
                placeholder="Email ID *"
                value={shooterForm.email}
                onChange={(e) =>
                  setShooterForm({ ...shooterForm, email: e.target.value })
                }
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={shooterForm.batchDaysId}
                  onChange={(e) =>
                    setShooterForm({
                      ...shooterForm,
                      batchDaysId: e.target.value,
                    })
                  }
                  className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white"
                >
                  {BATCH_DAYS.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label}
                    </option>
                  ))}
                </select>
                <select
                  value={shooterForm.slot}
                  onChange={(e) =>
                    setShooterForm({ ...shooterForm, slot: e.target.value })
                  }
                  className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white"
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((s) => (
                    <option key={s} value={s}>
                      Slot 0{s}
                    </option>
                  ))}
                </select>
              </div>
              <select
                value={shooterForm.sessionId}
                onChange={(e) =>
                  setShooterForm({ ...shooterForm, sessionId: e.target.value })
                }
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              >
                {SESSIONS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
              <select
                value={shooterForm.category}
                onChange={(e) =>
                  setShooterForm({ ...shooterForm, category: e.target.value })
                }
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Weapon / Rifle (Optional)"
                value={shooterForm.rifleNumber}
                onChange={(e) =>
                  setShooterForm({ ...shooterForm, rifleNumber: e.target.value })
                }
                className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white"
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddShooter(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs"
              >
                Add Shooter
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}