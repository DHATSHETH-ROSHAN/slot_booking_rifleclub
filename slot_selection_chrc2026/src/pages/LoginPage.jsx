import React from "react";
import { User, Lock } from "lucide-react";

export default function LoginPage({
  shooterIdentifier,
  setShooterIdentifier,
  shooterPassword,
  setShooterPassword,
  handleUnifiedLogin,
  authLoading,
  onGoToBooking,
}) {
  return (
    <div className="max-w-md mx-auto mt-8 bg-slate-900/90 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
      <div className="text-center space-y-1">
        <h2 className="text-xl font-bold text-white">Portal Login</h2>
        <p className="text-xs text-slate-400">
          Enter your mobile number or email ID to continue
        </p>
      </div>

      <form onSubmit={handleUnifiedLogin} className="space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            Mobile Number or Email ID
          </label>
          <div className="relative">
            <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
            <input
              type="text"
              required
              autoFocus
              placeholder="10-digit mobile or email ID"
              value={shooterIdentifier}
              onChange={(e) => setShooterIdentifier(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            Password
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
            <input
              type="password"
              required
              placeholder="Enter your password"
              value={shooterPassword}
              onChange={(e) => setShooterPassword(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl pl-10 pr-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
          <p className="text-[11px] text-slate-500 mt-1.5">
            Shooters: password is the first 4 letters of your registered name.
          </p>
        </div>
        <button
          type="submit"
          disabled={authLoading}
          className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-bold text-sm transition"
        >
          {authLoading ? "Signing in..." : "Login"}
        </button>
      </form>

      <div className="pt-4 border-t border-slate-800 text-center">
        <p className="text-xs text-slate-400 mb-2">
          Haven&apos;t registered a practice batch slot yet?
        </p>
        <button
          type="button"
          onClick={onGoToBooking}
          className="text-xs font-bold text-emerald-400 hover:text-emerald-300 underline"
        >
          Book a New Practice Slot →
        </button>
      </div>
    </div>
  );
}