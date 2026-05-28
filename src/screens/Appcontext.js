import React, { createContext, useContext, useState, useCallback } from 'react';
import { searchStudentByBarcode } from '../utils/barcodeSearch';

// ─────────────────────────────────────────────────────────────────────────────
// AppContext
//
// Holds all student data in memory and exposes:
//   students          — array of student objects (parsed from Excel)
//   setStudents       — replace entire dataset (called after Excel import)
//   markReceived(code)— find student by barcode, mark remark="Received",
//                       stamp receivedDate + receivedTime  (columns V & W)
//   scannedCount      — total successful scans this session
//   duplicateCount    — total duplicate scans this session
//   incrementScanned  — called by ScannerScreen on success
//   incrementDuplicate— called by ScannerScreen on duplicate
//   resetSession      — clears counters (optional, on new import)
//   importedFileName  — name of the last imported Excel file
//   setImportedFileName
// ─────────────────────────────────────────────────────────────────────────────

const AppContext = createContext(null);

export const AppProvider = ({ children }) => {
  const [students, setStudentsRaw]    = useState([]);
  const [scannedCount, setScannedCount]       = useState(0);
  const [duplicateCount, setDuplicateCount]   = useState(0);
  const [importedFileName, setImportedFileName] = useState('');

  // ── Replace student list (called after successful Excel parse) ────────────
  const setStudents = useCallback((data) => {
    setStudentsRaw(data);
    setScannedCount(0);
    setDuplicateCount(0);
  }, []);

  // ── Core function: find student by scanned barcode, mark as received ───────
  //
  // Returns: { found: bool, alreadyReceived: bool, studentData: object|null }
  //
  // ✅ FIX: uses searchStudentByBarcode which checks:
  //         • student.userId      (Excel col P — "User Id ", trimmed)
  //         • student.enrolmentNo (Excel col C)
  //         • student.sidhId      (Excel col H)
  //   Then stamps:
  //         • student.remark        = "Received"   (Excel col W / Remark)
  //         • student.receivedDate  = "DD-MM-YYYY" (Excel col V)
  //         • student.receivedTime  = "HH:MM:SS"   (for reference)
  // ─────────────────────────────────────────────────────────────────────────
  const markReceived = useCallback(
    (scannedCode) => {
      const student = searchStudentByBarcode(students, scannedCode);

      if (!student) {
        return { found: false, alreadyReceived: false, studentData: null };
      }

      if (student.remark === 'Received') {
        return { found: true, alreadyReceived: true, studentData: { ...student } };
      }

      // Build date/time stamp
      const now  = new Date();

      const dd   = String(now.getDate()).padStart(2, '0');
      const mm   = String(now.getMonth() + 1).padStart(2, '0');
      const yyyy = now.getFullYear();
      const dateStr = `${dd}-${mm}-${yyyy}`;

      const hh   = String(now.getHours()).padStart(2, '0');
      const min  = String(now.getMinutes()).padStart(2, '0');
      const ss   = String(now.getSeconds()).padStart(2, '0');
      const timeStr = `${hh}:${min}:${ss}`;

      // ✅ Mutate student in-place inside the array (same reference)
      // so the updated data is reflected in exports
      setStudentsRaw((prev) =>
        prev.map((s) => {
          // Match by the same barcode logic to find the right record
          const sUserId    = String(s.userId     || '').trim().toUpperCase();
          const sEnrolment = String(s.enrolmentNo || '').trim().toUpperCase();
          const sSidhId    = String(s.sidhId      || '').trim().toUpperCase();
          const code       = String(scannedCode).trim().toUpperCase();

          const isMatch =
            code === sUserId    || code === sEnrolment || code === sSidhId ||
            (sUserId    && (code.includes(sUserId)    || sUserId.includes(code)))    ||
            (sEnrolment && (code.includes(sEnrolment) || sEnrolment.includes(code))) ||
            (sSidhId    && (code.includes(sSidhId)    || sSidhId.includes(code)));

          if (isMatch && s.remark !== 'Received') {
            return {
              ...s,
              remark:       'Received',   // ← Column W
              receivedDate: dateStr,      // ← DD-MM-YYYY
              receivedTime: timeStr,      // ← HH:MM:SS
            };
          }
          return s;
        })
      );

      const updatedStudent = {
        ...student,
        remark:       'Received',
        receivedDate: dateStr,
        receivedTime: timeStr,
      };

      return { found: true, alreadyReceived: false, studentData: updatedStudent };
    },
    [students]
  );

  const incrementScanned   = useCallback(() => setScannedCount((c) => c + 1), []);
  const incrementDuplicate = useCallback(() => setDuplicateCount((c) => c + 1), []);

  const resetSession = useCallback(() => {
    setScannedCount(0);
    setDuplicateCount(0);
  }, []);

  return (
    <AppContext.Provider
      value={{
        students,
        setStudents,
        markReceived,
        scannedCount,
        duplicateCount,
        incrementScanned,
        incrementDuplicate,
        resetSession,
        importedFileName,
        setImportedFileName,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>');
  return ctx;
};

export default AppContext;