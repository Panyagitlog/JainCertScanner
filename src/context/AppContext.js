import React, { createContext, useContext, useState, useCallback, useRef } from 'react';

const AppContext = createContext(null);

export const AppProvider = ({ children }) => {
  const [students, setStudents] = useState([]);
  const [scannedCount, setScannedCount] = useState(0);
  const [duplicateCount, setDuplicateCount] = useState(0);
  const [fileName, setFileName] = useState(null);
  const [lastScanned, setLastScanned] = useState(null);
  // Map for fast lookups: normalizedUserId -> index in students array
  const userMapRef = useRef(new Map());

  const importStudents = useCallback((data, name) => {
    // Normalize userId ONLY — this is the PRIMARY KEY for lookups
    const normalizeUserId = (v = '') =>
      String(v || '')
        .replace(/[\u200B-\u200D\uFEFF]/g, '') // remove zero-width
        .replace(/\r|\n|\t/g, '')
        .replace(/\s+/g, '')                    // remove all spaces (critical!)
        .trim()
        .toUpperCase();

    // Data from parseExcelFile is ALREADY mapped to camelCase properties.
    // Just normalize the userId field and keep everything else as-is.
    const normalized = data.map((row) => ({
      studentName:     row.studentName     || '',
      enrolmentNo:     row.enrolmentNo     || '',
      courseName:      row.courseName      || '',
      courseCode:      row.courseCode      || '',
      courseStartDate: row.courseStartDate || '',
      courseEndDate:   row.courseEndDate   || '',
      industryOJT:     row.industryOJT     || '',
      ojtStatus:       row.ojtStatus       || '',
      institutionalClient: row.institutionalClient || '',
      sidhId:          row.sidhId          || '',
      userId:          normalizeUserId(row.userId || ''),  // ONLY normalize userId
      password:        row.password        || '',
      result:          row.result          || '',
      grade:           row.grade           || '',
      remark:          row.remark          || '',
      aadharNo:        row.aadharNo        || '',
      fathersName:     row.fathersName     || '',
      mothersName:     row.mothersName     || '',
      dob:             row.dob             || '',
      mobileNumber:    row.mobileNumber    || '',
      email:           row.email           || '',
      receivedDate:    row.receivedDate    || '',
      receivedTime:    row.receivedTime    || '',
    }));

    // Build fast lookup map: userId (already normalized) → student index
    // ONLY search by userId — it is the PRIMARY KEY
    userMapRef.current.clear();
    normalized.forEach((s, idx) => {
      if (s.userId) {
        userMapRef.current.set(s.userId, idx);
      }
    });

    // ✅ DEBUG: Log first 5 students to verify import
    console.log('\n╔════════════════════════════════════════════╗');
    console.log('║         EXCEL IMPORT DEBUG              ║');
    console.log('╚════════════════════════════════════════════╝');
    console.log(`Total students imported: ${normalized.length}`);
    console.log(`Map entries created: ${userMapRef.current.size}\n`);
    
    normalized.slice(0, 5).forEach((s, i) => {
      console.log(`[${i}] Student: ${s.studentName}`);
      console.log(`    userId (search key): "${s.userId}"`);
      console.log(`    industryOJT: ${s.industryOJT}`);
      console.log(`    courseName: ${s.courseName}`);
      console.log(`    mobileNumber: ${s.mobileNumber}`);
      console.log('');
    });
    
    console.log('First 10 map keys:', Array.from(userMapRef.current.keys()).slice(0, 10));
    console.log('╔════════════════════════════════════════════╗\n');

    setStudents(normalized);
    setScannedCount(0);
    setDuplicateCount(0);
    setFileName(name);
  }, []);

  const markReceived = useCallback((identifier) => {
    // Normalize barcode using same logic as scanner
    const normalizeUserId = (v = '') =>
      String(v || '')
        .replace(/[\u200B-\u200D\uFEFF]/g, '') // zero-width chars
        .replace(/\r|\n|\t/g, '')              // line breaks
        .replace(/\s+/g, '')                    // all spaces
        .trim()
        .toUpperCase();

    const scanned = normalizeUserId(identifier);
    
    // ✅ DEBUG: Log barcode scan and lookup attempt
    console.log('\n╔════════════════════════════════════════╗');
    console.log('║       BARCODE SCAN LOOKUP DEBUG         ║');
    console.log('╚════════════════════════════════════════╝');
    console.log(`Raw scanned:      "${identifier}"`);
    console.log(`Normalized:       "${scanned}"`);
    console.log(`Map has entries:  ${userMapRef.current.size} students`);
    
    // Lookup ONLY by userId (PRIMARY KEY)
    const idx = userMapRef.current.get(scanned);
    
    if (idx === undefined) {
      console.log(`❌ NOT FOUND in userId map`);
      console.log('First 10 keys in map:', Array.from(userMapRef.current.keys()).slice(0, 10));
      console.log('╚════════════════════════════════════════╝\n');
      return { found: false, alreadyReceived: false, studentData: null };
    }
    
    console.log(`✅ FOUND at index ${idx}`);

    // Track result outside state setter (since state updates are async)
    let found = false;
    let alreadyReceived = false;
    let returnedStudentData = null;

    setStudents((prev) => {
      const copy = [...prev];
      const s = copy[idx];
      if (!s) return prev;
      
      found = true;
      
      if (s.remark === 'Received') {
        alreadyReceived = true;
        returnedStudentData = { ...s };
        console.log(`⚠️  ALREADY RECEIVED: ${s.studentName}`);
        console.log('╚════════════════════════════════════════╝\n');
        return copy;
      }

      const now = new Date();
      const date = now.toLocaleDateString('en-IN');
      const time = now.toLocaleTimeString('en-IN');
      const updated = { ...s, remark: 'Received', receivedDate: date, receivedTime: time };
      copy[idx] = updated;
      returnedStudentData = { ...updated };

      console.log(`✅ MARKED RECEIVED: ${s.studentName}`);
      console.log(`   Industry: ${updated.industryOJT}`);
      console.log(`   Course: ${updated.courseName}`);
      console.log('╚════════════════════════════════════════╝\n');

      return copy;
    });

    // setLastScanned to prevent accidental duplicates by UI
    if (returnedStudentData && returnedStudentData.userId) setLastScanned(returnedStudentData.userId);

    return { found, alreadyReceived, studentData: returnedStudentData };
  }, [setLastScanned]);

  const incrementDuplicate = useCallback(() => {
    setDuplicateCount((c) => c + 1);
  }, []);

  const incrementScanned = useCallback(() => {
    setScannedCount((c) => c + 1);
  }, []);

  const totalImported = students.length;
  const totalScanned = students.filter((s) => s.remark === 'Received').length;
  const pending = totalImported - totalScanned;

  return (
    <AppContext.Provider
      value={{
        students,
        fileName,
        scannedCount,
        duplicateCount,
        totalImported,
        totalScanned,
        pending,
        lastScanned,
        setLastScanned,
        importStudents,
        markReceived,
        incrementDuplicate,
        incrementScanned,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
};
