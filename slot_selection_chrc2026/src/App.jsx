import React, { useState, useEffect } from "react";
import { db, auth } from "./firebase";
import { initializeApp } from "firebase/app";
import {
  collection,
  doc,
  onSnapshot,
  runTransaction,
  deleteDoc,
  updateDoc,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updatePassword,
  onAuthStateChanged,
  signOut,
  setPersistence,
  browserSessionPersistence,
} from "firebase/auth";
import { jsPDF } from "jspdf";
import {
  Target,
  AlertTriangle,
  CheckCircle2,
  X,
  ArrowLeft,
  LogOut,
} from "lucide-react";

import {
  LOCK_CATEGORY_TO_OPEN_SIGHT,
  COACH_SESSION_TIMEOUT_MINUTES,
  BATCH_DAYS,
  SESSIONS,
  CATEGORIES,
  getShooterPassword,
  getTodayStr,
  getAutoScheduleFromTime,
} from "./constants";

import LoginPage from "./pages/LoginPage";
import ShooterDashboard from "./pages/ShooterDashboard";
import CoachDashboard from "./pages/CoachDashboard";
import BookingPage from "./pages/BookingPage";
import AdminDashboard from "./pages/AdminDashboard";

export default function App() {
  const [view, setView] = useState("login");

  const [allBookings, setAllBookings] = useState([]);
  const [allCoaches, setAllCoaches] = useState([]);
  const [allAttendance, setAllAttendance] = useState({});
  const [loadingBookings, setLoadingBookings] = useState(true);

  const [selectedBatchDays, setSelectedBatchDays] = useState(BATCH_DAYS[0].id);
  const [selectedSession, setSelectedSession] = useState(SESSIONS[0].id);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [attendanceDate, setAttendanceDate] = useState(getTodayStr());

  const [shooterIdentifier, setShooterIdentifier] = useState("");
  const [shooterPassword, setShooterPassword] = useState("");
  const [loggedInShooter, setLoggedInShooter] = useState(null);
  const [coachUnlocked, setCoachUnlocked] = useState(false);
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);

  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Monitor Admin & Coach Auth
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (user && user.email && user.email.endsWith("@chrc.superadmin")) {
        setAdminUnlocked(true);
        setCoachUnlocked(false);
        setView("admin_dashboard");
      } else if (
        user &&
        user.email &&
        (user.email.endsWith("@chrc.coach") || user.email.endsWith("@chrc.admin"))
      ) {
        setCoachUnlocked(true);
        setAdminUnlocked(false);
        setView("coach_dashboard");
      } else {
        setCoachUnlocked(false);
        setAdminUnlocked(false);
      }
    });
    return () => unsubAuth();
  }, []);

  // Auto-select Date, Batch Day & Nearest Session from internet time (IST)
  const syncAttendanceSchedule = async () => {
    const { dateStr, batchId, sessionId } = await getAutoScheduleFromTime();
    setAttendanceDate(dateStr);
    setSelectedBatchDays(batchId);
    setSelectedSession(sessionId);
  };

  useEffect(() => {
    syncAttendanceSchedule();
  }, [coachUnlocked]);

  // Auto-logout Coach / Admin after 15 mins
  useEffect(() => {
    if (!coachUnlocked && !adminUnlocked) return;
    const timer = setTimeout(async () => {
      await signOut(auth);
      setCoachUnlocked(false);
      setAdminUnlocked(false);
      setView("login");
      alert("Session locked automatically after 15 minutes for security.");
    }, COACH_SESSION_TIMEOUT_MINUTES * 60 * 1000);
    return () => clearTimeout(timer);
  }, [coachUnlocked, adminUnlocked]);

  // Listen to bookings
  useEffect(() => {
    setLoadingBookings(true);
    const unsub = onSnapshot(
      collection(db, "batch_bookings"),
      (snapshot) => {
        const list = [];
        snapshot.forEach((docSnap) =>
          list.push({ id: docSnap.id, ...docSnap.data() })
        );
        setAllBookings(list);
        setLoadingBookings(false);
      },
      (err) => {
        console.error(err);
        setErrorMsg("Database connection error. Check Firestore rules.");
        setLoadingBookings(false);
      }
    );
    return () => unsub();
  }, []);

  // Listen to coaches (for Admin & Coach Dashboards)
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, "coaches"),
      (snapshot) => {
        const list = [];
        snapshot.forEach((docSnap) =>
          list.push({ id: docSnap.id, ...docSnap.data() })
        );
        setAllCoaches(list);
      },
      (err) => {
        console.error("Coaches listener error:", err);
      }
    );
    return () => unsub();
  }, []);

  // Listen to attendance
  useEffect(() => {
    const unsub = onSnapshot(collection(db, "attendance"), (snapshot) => {
      const map = {};
      snapshot.forEach((docSnap) => {
        map[docSnap.id] = docSnap.data().records || {};
      });
      setAllAttendance(map);
    });
    return () => unsub();
  }, []);

  // Keep logged-in shooter synced with edits
  useEffect(() => {
    if (!loggedInShooter) return;
    const updated = allBookings.find((b) => b.id === loggedInShooter.id);
    if (updated) setLoggedInShooter(updated);
  }, [allBookings]);

  const currentSlotBookings = allBookings
    .filter(
      (b) =>
        b.batchDaysId === selectedBatchDays && b.sessionId === selectedSession
    )
    .sort((a, b) => (a.slot || a.lane) - (b.slot || b.lane));

  const currentCoachMobile = auth.currentUser?.email
    ? auth.currentUser.email.split("@")[0]
    : null;
  const currentCoach = currentCoachMobile
    ? allCoaches.find(
        (c) => c.id === currentCoachMobile || c.mobile === currentCoachMobile
      ) || null
    : null;

  // Unified Login (Admin -> Coach -> Shooter)
  const handleUnifiedLogin = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    const rawInput = shooterIdentifier.trim();
    const idLower = rawInput.toLowerCase();
    const cleanPhone = rawInput.replace(/\D/g, "");
    const rawPass = shooterPassword.trim();

    if (!rawInput || !rawPass) {
      setErrorMsg("Please enter your Mobile Number / Email ID and password.");
      return;
    }

    setAuthLoading(true);
    try {
      if (cleanPhone.length === 10 && !idLower.includes("@")) {
        await setPersistence(auth, browserSessionPersistence);

        // 1. Try Admin login (@chrc.superadmin)
        try {
          await signInWithEmailAndPassword(
            auth,
            `${cleanPhone}@chrc.superadmin`,
            rawPass
          );
          setAdminUnlocked(true);
          setCoachUnlocked(false);
          setShooterIdentifier("");
          setShooterPassword("");
          setView("admin_dashboard");
          return;
        } catch {}

        // 2. Try new Coach login (@chrc.coach) — exact password OR first-4-letters default
        const coachAttempts = [rawPass];
        if (rawPass.length === 4) {
          coachAttempts.push(`${rawPass.toLowerCase()}12`);
        }
        for (const attempt of coachAttempts) {
          try {
            await signInWithEmailAndPassword(
              auth,
              `${cleanPhone}@chrc.coach`,
              attempt
            );
            setCoachUnlocked(true);
            setAdminUnlocked(false);
            setShooterIdentifier("");
            setShooterPassword("");
            setView("coach_dashboard");
            return;
          } catch {}
        }

        // 3. Try legacy Coach login (@chrc.admin)
        try {
          await signInWithEmailAndPassword(
            auth,
            `${cleanPhone}@chrc.admin`,
            rawPass
          );
          setCoachUnlocked(true);
          setAdminUnlocked(false);
          setShooterIdentifier("");
          setShooterPassword("");
          setView("coach_dashboard");
          return;
        } catch {}
      }

      // 4. Check Shooter list
      const found = allBookings.find(
        (b) =>
          (cleanPhone.length === 10 && b.mobile === cleanPhone) ||
          (b.email && b.email.toLowerCase() === idLower)
      );

      if (!found) {
        setErrorMsg("No account found with that Mobile Number or Email ID.");
        return;
      }

      // Use customPassword if shooter already set one; otherwise first 4 letters of name
      const expectedPass = found.customPassword
        ? found.customPassword
        : getShooterPassword(found.shooterName);

      if (rawPass.toLowerCase() !== expectedPass.toLowerCase()) {
        setErrorMsg(
          found.customPassword
            ? "Incorrect password. Please enter your updated password."
            : "Incorrect password. Shooters: use the first 4 letters of your registered name."
        );
        return;
      }

      setLoggedInShooter(found);
      setShooterIdentifier("");
      setShooterPassword("");
      setView("shooter_dashboard");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    if (coachUnlocked || adminUnlocked) {
      await signOut(auth);
      setCoachUnlocked(false);
      setAdminUnlocked(false);
    }
    setLoggedInShooter(null);
    setErrorMsg("");
    setSuccessMsg("");
    setView("login");
  };

// Coach: Update own password (Firebase Auth + Firestore flag)
  const handleCoachChangePassword = async (newPassword) => {
    setErrorMsg("");
    const trimmed = newPassword.trim();
    if (trimmed.length < 6) {
      return { ok: false, error: "Password must be at least 6 characters long." };
    }
    try {
      const currentUser = auth.currentUser;
      if (!currentUser) {
        return { ok: false, error: "Session expired. Please log out and log in again." };
      }

      await updatePassword(currentUser, trimmed);

      const mobileKey = currentUser.email.split("@")[0];
      await setDoc(
        doc(db, "coaches", mobileKey),
        { passwordChanged: true },
        { merge: true }
      );

      setSuccessMsg("Password updated successfully! Use it next time you log in.");
      setTimeout(() => setSuccessMsg(""), 3000);
      return { ok: true };
    } catch (err) {
      console.error("Coach password update error:", err);
      if (err.code === "auth/requires-recent-login") {
        return {
          ok: false,
          error: "For security, please log out, log back in, and try changing your password again.",
        };
      }
      return { ok: false, error: err.message || "Failed to update password." };
    }
  };

  // Coach: Update own profile & certifications
  const handleCoachUpdateProfile = async (coachId, profileData) => {
    setErrorMsg("");
    try {
      await updateDoc(doc(db, "coaches", coachId), {
        name: profileData.name.trim(),
        email: (profileData.email || "").trim().toLowerCase(),
        designation: (profileData.designation || "Rifle Shooting Coach").trim(),
        dob: (profileData.dob || "").trim(),
        certifications: profileData.certifications || [],
      });
      setSuccessMsg("Your coach profile has been updated.");
      setTimeout(() => setSuccessMsg(""), 3000);
      return true;
    } catch (err) {
      setErrorMsg("Failed to update coach profile: " + err.message);
      return false;
    }
  };

  // Admin: Add / Remove Coach
  const handleAddCoach = async (coachForm) => {
    setErrorMsg("");
    const cleanMobile = coachForm.mobile.replace(/\D/g, "");
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      setErrorMsg("Enter a valid 10-digit mobile number for the coach.");
      return false;
    }

    const defaultFour = getShooterPassword(coachForm.name);
    const initialAuthPass = `${defaultFour}12`; // 6 chars to satisfy Firebase Auth minimum
    const coachAuthEmail = `${cleanMobile}@chrc.coach`;

    try {
      // Create Firebase Auth user on a secondary app so Admin stays logged in
      const secondaryApp = initializeApp(
        auth.app.options,
        "SecondaryCoachCreator"
      );
      const secondaryAuth = getAuth(secondaryApp);
      try {
        await createUserWithEmailAndPassword(
          secondaryAuth,
          coachAuthEmail,
          initialAuthPass
        );
      } catch (authErr) {
        if (authErr.code !== "auth/email-already-in-use") {
          throw authErr;
        }
      } finally {
        await signOut(secondaryAuth);
      }

      // Save coach record to Firestore
      await setDoc(doc(db, "coaches", cleanMobile), {
        name: coachForm.name.trim(),
        mobile: cleanMobile,
        email: coachForm.email.trim().toLowerCase(),
        authEmail: coachAuthEmail,
        designation: coachForm.designation.trim() || "Rifle Shooting Coach",
        passwordChanged: false,
        createdAt: serverTimestamp(),
      });

      setSuccessMsg(
        `Coach added! Login ID: ${cleanMobile} (${coachAuthEmail}), initial password: "${defaultFour}".`
      );
      setTimeout(() => setSuccessMsg(""), 5000);
      return true;
    } catch (err) {
      setErrorMsg("Failed to add coach: " + err.message);
      return false;
    }
  };

  const handleDeleteCoach = async (coach) => {
    setErrorMsg("");
    try {
      await deleteDoc(doc(db, "coaches", coach.id));
      setSuccessMsg(`Removed coach ${coach.name}.`);
      setTimeout(() => setSuccessMsg(""), 3000);
    } catch (err) {
      setErrorMsg("Failed to remove coach: " + err.message);
    }
  };

  // Admin: Add Shooter directly
  const handleAddShooter = async (form) => {
    setErrorMsg("");
    const cleanMobile = form.mobile.replace(/\D/g, "");
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      setErrorMsg("Enter a valid 10-digit mobile number.");
      return false;
    }

    const slotNum = Number(form.slot);
    const slotDocId = `${form.batchDaysId}_${form.sessionId}_S${slotNum}`;
    const slotRef = doc(db, "batch_bookings", slotDocId);
    const mobileRef = doc(db, "batch_mobile_locks", `MOBILE_${cleanMobile}`);

    const batchDaysLabel =
      BATCH_DAYS.find((d) => d.id === form.batchDaysId)?.label ||
      form.batchDaysId;
    const sessionLabel =
      SESSIONS.find((s) => s.id === form.sessionId)?.label || form.sessionId;

    const bookingPayload = {
      batchDaysId: form.batchDaysId,
      batchDaysLabel,
      sessionId: form.sessionId,
      sessionLabel,
      slot: slotNum,
      shooterName: form.shooterName.trim(),
      mobile: cleanMobile,
      email: form.email.trim().toLowerCase(),
      category: form.category || CATEGORIES[0],
      rifleNumber: form.rifleNumber.trim() || "Club Rifle",
      createdAt: serverTimestamp(),
    };

    try {
      await runTransaction(db, async (tx) => {
        if ((await tx.get(slotRef)).exists())
          throw new Error(`Slot 0${slotNum} is already booked in that session!`);
        if ((await tx.get(mobileRef)).exists())
          throw new Error("Mobile number is already registered.");
        tx.set(slotRef, bookingPayload);
        tx.set(mobileRef, {
          batchDaysId: form.batchDaysId,
          batchDaysLabel,
          sessionId: form.sessionId,
          slot: slotNum,
          shooterName: form.shooterName.trim(),
          email: form.email.trim().toLowerCase(),
          slotDocId,
        });
      });

      setSuccessMsg(`Added shooter ${form.shooterName.trim()}.`);
      setTimeout(() => setSuccessMsg(""), 3000);
      return true;
    } catch (err) {
      setErrorMsg(err.message || "Failed to add shooter.");
      return false;
    }
  };

  // Shooter: Save Date of Birth & Membership ID
  const handleShooterUpdateProfile = async (bookingId, dob, membershipId) => {
    setErrorMsg("");
    try {
      await updateDoc(doc(db, "batch_bookings", bookingId), {
        dob: dob.trim(),
        membershipId: membershipId.trim(),
      });
      setSuccessMsg("Profile updated! Now please set your new password.");
      setTimeout(() => setSuccessMsg(""), 3000);
      return true;
    } catch (err) {
      setErrorMsg("Failed to update profile: " + err.message);
      return false;
    }
  };

  // Shooter: Save New Custom Password
  const handleShooterChangePassword = async (bookingId, newPassword) => {
    setErrorMsg("");
    if (newPassword.trim().length < 4) {
      setErrorMsg("Password must be at least 4 characters long.");
      return false;
    }
    try {
      await updateDoc(doc(db, "batch_bookings", bookingId), {
        customPassword: newPassword.trim(),
      });
      setSuccessMsg("Password updated! Use it next time you log in.");
      setTimeout(() => setSuccessMsg(""), 3000);
      return true;
    } catch (err) {
      setErrorMsg("Failed to update password: " + err.message);
      return false;
    }
  };

  // Mark / Undo Holiday
  const handleMarkSessionHoliday = async (bookingsInSession, markAsHoliday) => {
    setErrorMsg("");
    try {
      const dateRef = doc(db, "attendance", attendanceDate);
      const updatedRecords = { ...(allAttendance[attendanceDate] || {}) };

      bookingsInSession.forEach((b) => {
        if (markAsHoliday) {
          updatedRecords[b.id] = "holiday";
        } else {
          delete updatedRecords[b.id];
        }
      });

      await setDoc(dateRef, {
        date: attendanceDate,
        records: updatedRecords,
        updatedAt: serverTimestamp(),
      });

      setSuccessMsg(
        markAsHoliday
          ? `Marked Holiday for this session on ${attendanceDate}.`
          : `Removed Holiday for this session on ${attendanceDate}.`
      );
      setTimeout(() => setSuccessMsg(""), 3000);
    } catch (err) {
      setErrorMsg("Failed to update holiday: " + err.message);
    }
  };

  // Save entire session's draft attendance in one batch write
  const handleSaveBatchAttendance = async (bookingsInSession, draftMap) => {
    setErrorMsg("");
    try {
      const dateRef = doc(db, "attendance", attendanceDate);
      const updatedRecords = { ...(allAttendance[attendanceDate] || {}) };

      bookingsInSession.forEach((b) => {
        updatedRecords[b.id] =
          draftMap[b.id] === "present" ? "present" : "absent";
      });

      await setDoc(
        dateRef,
        {
          date: attendanceDate,
          records: updatedRecords,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setSuccessMsg(`Attendance saved for ${attendanceDate}.`);
      setTimeout(() => setSuccessMsg(""), 3000);
      return true;
    } catch (err) {
      setErrorMsg("Failed to save attendance: " + err.message);
      return false;
    }
  };

  const getShooterAttendanceHistory = (bookingId) => {
    const entries = Object.entries(allAttendance)
      .filter(([, records]) => records[bookingId])
      .map(([date, records]) => ({ date, status: records[bookingId] }))
      .sort((a, b) => b.date.localeCompare(a.date));
    const presentCount = entries.filter((e) => e.status === "present").length;
    const totalCount = entries.filter((e) => e.status !== "holiday").length;
    return { entries, presentCount, totalCount };
  };

  const handleSaveEditShooter = async (booking, form) => {
    setErrorMsg("");
    const cleanMobile = form.mobile.replace(/\D/g, "");
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      setErrorMsg("Enter a valid 10-digit mobile number.");
      return false;
    }

    try {
      await updateDoc(doc(db, "batch_bookings", booking.id), {
        shooterName: form.shooterName.trim(),
        mobile: cleanMobile,
        email: form.email.trim().toLowerCase(),
        category: form.category,
        rifleNumber: form.rifleNumber.trim() || "Club Rifle",
      });

      if (cleanMobile !== booking.mobile) {
        await deleteDoc(
          doc(db, "batch_mobile_locks", `MOBILE_${booking.mobile}`)
        );
        await setDoc(doc(db, "batch_mobile_locks", `MOBILE_${cleanMobile}`), {
          batchDaysId: booking.batchDaysId,
          batchDaysLabel: booking.batchDaysLabel,
          sessionId: booking.sessionId,
          slot: booking.slot || booking.lane,
          shooterName: form.shooterName.trim(),
          email: form.email.trim().toLowerCase(),
          slotDocId: booking.id,
        });
      }

      setSuccessMsg(`Updated details for ${form.shooterName.trim()}.`);
      setTimeout(() => setSuccessMsg(""), 3000);
      return true;
    } catch (err) {
      setErrorMsg("Failed to update shooter: " + err.message);
      return false;
    }
  };

  const handleCoachDeleteBooking = async (booking) => {
    const slotNum = booking.slot || booking.lane;
    try {
      await deleteDoc(doc(db, "batch_bookings", booking.id));
      await deleteDoc(doc(db, "batch_mobile_locks", `MOBILE_${booking.mobile}`));
      setSuccessMsg(`Removed ${booking.shooterName} from Slot ${slotNum}.`);
      setTimeout(() => setSuccessMsg(""), 3000);
    } catch (err) {
      setErrorMsg("Error removing booking: " + err.message);
    }
  };

  const handleConfirmBooking = async ({
    fullName,
    mobile,
    email,
    category,
    rifleNumber,
  }) => {
    setErrorMsg("");
    const activeCategory = LOCK_CATEGORY_TO_OPEN_SIGHT
      ? CATEGORIES[0]
      : category || CATEGORIES[0];
    const slotDocId = `${selectedBatchDays}_${selectedSession}_S${selectedSlot}`;
    const slotRef = doc(db, "batch_bookings", slotDocId);
    const mobileRef = doc(db, "batch_mobile_locks", `MOBILE_${mobile}`);

    const batchDaysLabel =
      BATCH_DAYS.find((d) => d.id === selectedBatchDays)?.label ||
      selectedBatchDays;
    const sessionLabel =
      SESSIONS.find((s) => s.id === selectedSession)?.label || selectedSession;

    const bookingPayload = {
      batchDaysId: selectedBatchDays,
      batchDaysLabel,
      sessionId: selectedSession,
      sessionLabel,
      slot: selectedSlot,
      shooterName: fullName,
      mobile,
      email,
      category: activeCategory,
      rifleNumber,
      createdAt: serverTimestamp(),
    };

    try {
      await runTransaction(db, async (tx) => {
        if ((await tx.get(slotRef)).exists())
          throw new Error("This slot was just taken!");
        if ((await tx.get(mobileRef)).exists())
          throw new Error("Mobile number is already registered.");
        tx.set(slotRef, bookingPayload);
        tx.set(mobileRef, {
          batchDaysId: selectedBatchDays,
          batchDaysLabel,
          sessionId: selectedSession,
          slot: selectedSlot,
          shooterName: fullName,
          email,
          slotDocId,
        });
      });

      setSelectedSlot(null);
      setLoggedInShooter({ id: slotDocId, ...bookingPayload });
      setSuccessMsg(
        `Slot booked! Login anytime with your Mobile/Email and password "${getShooterPassword(
          fullName
        )}".`
      );
      setView("shooter_dashboard");
      return true;
    } catch (err) {
      setErrorMsg(err.message || "Failed to book slot.");
      return false;
    }
  };

  const handleDownloadPassPdf = (shooter) => {
    if (!shooter) return;
    const docPdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a5",
    });
    const pageWidth = docPdf.internal.pageSize.getWidth();
    const passId = `CHRC-${shooter.batchDaysId.toUpperCase()}-S${String(
      shooter.slot
    ).padStart(2, "0")}`;

    docPdf.setFillColor(15, 23, 42);
    docPdf.rect(0, 0, pageWidth, 34, "F");
    docPdf.setFillColor(16, 185, 129);
    docPdf.rect(0, 34, pageWidth, 2.5, "F");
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
    docPdf.text(`Pass ID: ${passId}`, pageWidth / 2, 29, { align: "center" });

    docPdf.setDrawColor(203, 213, 225);
    docPdf.setFillColor(248, 250, 252);
    docPdf.roundedRect(12, 44, pageWidth - 24, 114, 3, 3, "FD");
    docPdf.setFillColor(236, 253, 245);
    docPdf.setDrawColor(16, 185, 129);
    docPdf.roundedRect(18, 50, pageWidth - 36, 16, 2, 2, "FD");
    docPdf.setFont("helvetica", "bold");
    docPdf.setFontSize(12);
    docPdf.setTextColor(6, 95, 70);
    docPdf.text(
      `RESERVED SLOT: SLOT ${String(shooter.slot).padStart(2, "0")}`,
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

    const rows = [
      ["Shooter Name", shooter.shooterName],
      ["Mobile Number", shooter.mobile],
      ["Email ID", shooter.email || "-"],
      ["Practice Days", shooter.batchDaysLabel],
      ["Session Timing", shooter.sessionLabel],
      ["Category", shooter.category],
      ["Weapon / Rifle", shooter.rifleNumber || "Club Rifle"],
    ];
    let yPos = 76;
    rows.forEach(([label, value], i) => {
      docPdf.setFont("helvetica", "bold");
      docPdf.setFontSize(9);
      docPdf.setTextColor(100, 116, 139);
      docPdf.text(label, 18, yPos);
      docPdf.setTextColor(15, 23, 42);
      docPdf.text(
        docPdf.splitTextToSize(String(value), 68),
        pageWidth - 18,
        yPos,
        { align: "right" }
      );
      if (i < rows.length - 1) {
        docPdf.setDrawColor(226, 232, 240);
        docPdf.line(18, yPos + 4, pageWidth - 18, yPos + 4);
      }
      yPos += 11.5;
    });

    const safeName = shooter.shooterName.trim().replace(/[^a-zA-Z0-9]/g, "_");
    docPdf.save(
      `CHRC_Pass_${safeName}_S${String(shooter.slot).padStart(2, "0")}.pdf`
    );
  };

  const handleExportCsv = () => {
    if (allBookings.length === 0) return alert("No bookings to export.");
    const headers = [
      "Batch Days",
      "Session Timing",
      "Slot",
      "Shooter Name",
      "Mobile",
      "Email",
      "Category",
      "Weapon",
      "Present Days",
      "Total Marked Days",
    ];
    const rows = allBookings.map((b) => {
      const stats = getShooterAttendanceHistory(b.id);
      return [
        `"${b.batchDaysLabel}"`,
        `"${b.sessionLabel}"`,
        `"SLOT ${String(b.slot || b.lane).padStart(2, "0")}"`,
        `"${b.shooterName}"`,
        `"${b.mobile}"`,
        `"${b.email || "-"}"`,
        `"${b.category}"`,
        `"${b.rifleNumber || "Club Rifle"}"`,
        stats.presentCount,
        stats.totalCount,
      ];
    });
    const csv =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const link = document.createElement("a");
    link.href = encodeURI(csv);
    link.download = "Chennai_Rifle_Club_Roster_Attendance.csv";
    link.click();
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 pb-16">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
              <Target className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white">
                Chennai Rifle Club
              </h1>
              <p className="text-xs text-slate-400">
                Shooter Attendance, Digital Pass & Batch Portal
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {view === "login" && (
              <button
                onClick={() => {
                  setErrorMsg("");
                  setView("booking");
                }}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 transition"
              >
                New Shooter? Book Slot
              </button>
            )}
            {view === "booking" && (
              <button
                onClick={() => {
                  setErrorMsg("");
                  setView("login");
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Login
              </button>
            )}
            {(view === "shooter_dashboard" ||
              view === "coach_dashboard" ||
              view === "admin_dashboard") && (
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 transition"
              >
                <LogOut className="w-4 h-4 text-rose-400" /> Logout
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 pt-6 space-y-6">
        {errorMsg && (
          <div className="flex items-start gap-3 p-4 rounded-xl bg-rose-500/10 border border-rose-500/40 text-rose-200 text-sm">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="flex-1">{errorMsg}</div>
            <button onClick={() => setErrorMsg("")}>
              <X className="w-4 h-4 text-rose-400" />
            </button>
          </div>
        )}
        {successMsg && (
          <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/40 text-emerald-200 text-sm">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="flex-1">{successMsg}</div>
            <button onClick={() => setSuccessMsg("")}>
              <X className="w-4 h-4 text-emerald-400" />
            </button>
          </div>
        )}

        {view === "login" && (
          <LoginPage
            shooterIdentifier={shooterIdentifier}
            setShooterIdentifier={setShooterIdentifier}
            shooterPassword={shooterPassword}
            setShooterPassword={setShooterPassword}
            handleUnifiedLogin={handleUnifiedLogin}
            authLoading={authLoading}
            onGoToBooking={() => {
              setErrorMsg("");
              setView("booking");
            }}
          />
        )}

        {view === "shooter_dashboard" && loggedInShooter && (
          <ShooterDashboard
            shooter={loggedInShooter}
            attendanceStats={getShooterAttendanceHistory(loggedInShooter.id)}
            onDownloadPassPdf={handleDownloadPassPdf}
            onUpdateProfile={handleShooterUpdateProfile}
            onChangePassword={handleShooterChangePassword}
          />
        )}

        {view === "coach_dashboard" && coachUnlocked && (
          <CoachDashboard
            currentCoach={currentCoach}
            onUpdateCoachProfile={handleCoachUpdateProfile}
            onChangeCoachPassword={handleCoachChangePassword}
            selectedBatchDays={selectedBatchDays}
            setSelectedBatchDays={setSelectedBatchDays}
            selectedSession={selectedSession}
            setSelectedSession={setSelectedSession}
            currentSlotBookings={currentSlotBookings}
            allAttendance={allAttendance}
            attendanceDate={attendanceDate}
            setAttendanceDate={setAttendanceDate}
            onMarkSessionHoliday={handleMarkSessionHoliday}
            onSaveBatchAttendance={handleSaveBatchAttendance}
            onSyncSchedule={syncAttendanceSchedule}
            onSaveEditShooter={handleSaveEditShooter}
            onDeleteBooking={handleCoachDeleteBooking}
            onExportCsv={handleExportCsv}
          />
        )}

        {view === "admin_dashboard" && adminUnlocked && (
          <AdminDashboard
            allBookings={allBookings}
            allCoaches={allCoaches}
            onAddCoach={handleAddCoach}
            onDeleteCoach={handleDeleteCoach}
            onAddShooter={handleAddShooter}
            onDeleteBooking={handleCoachDeleteBooking}
            onDownloadPassPdf={handleDownloadPassPdf}
          />
        )}

        {view === "booking" && (
          <BookingPage
            selectedBatchDays={selectedBatchDays}
            setSelectedBatchDays={setSelectedBatchDays}
            selectedSession={selectedSession}
            setSelectedSession={setSelectedSession}
            selectedSlot={selectedSlot}
            setSelectedSlot={setSelectedSlot}
            currentSlotBookings={currentSlotBookings}
            loadingBookings={loadingBookings}
            allBookings={allBookings}
            onConfirmBooking={handleConfirmBooking}
            setErrorMsg={setErrorMsg}
          />
        )}
      </main>
    </div>
  );
}