import * as XLSX from 'xlsx';
// ✅ Use legacy import to fix deprecated readAsStringAsync/writeAsStringAsync
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

// ─────────────────────────────────────────────────────────────────────────────
// PARSE EXCEL FILE
// Excel column layout (your actual sheet):
//   A  Industry for OJT
//   B  Student Name
//   C  Enrolment No
//   D  students course name
//   E  Course Code
//   F  Course Start Date (DD-MM-YYYY)
//   G  Course End Date (DD-MM-YYYY)
//   H  SIDH Ragistration ID
//   I  OJT STATUS
//   J  Student Email
//   K  Date Of Birth (DD-MM-YYYY)
//   L  Mobile Number
//   M  Aadhar No
//   N  Fathers Name
//   O  Mothers Name
//   P  User Id          ← ⚠️ trailing space in header: "User Id "
//   Q  Passward
//   R  Result
//   S  Grade
//   T  (empty or extra)
//   U  Remark           ← we READ existing remark from here
//   V  Received Date    ← we WRITE date when scanned
//   W  Received Time    ← we WRITE time when scanned
//
// NOTE: The header "User Id " has a TRAILING SPACE — we normalize all headers
//       with .trim() so it maps correctly to student.userId.
// ─────────────────────────────────────────────────────────────────────────────

export const parseExcelFile = async (uri) => {
  try {
    const fileContent = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    const workbook = XLSX.read(fileContent, { type: 'base64' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];

    // Get raw rows — defval: '' ensures empty cells aren't undefined
    const rawData = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

    // ✅ KEY FIX: normalize ALL header keys by trimming whitespace
    // This fixes "User Id " (trailing space) → "User Id"
    const data = rawData.map((row) => {
      const n = {}; // normalized row
      Object.keys(row).forEach((key) => {
        n[key.trim()] = typeof row[key] === 'string' ? row[key].trim() : row[key];
      });

      return {
        industryOJT:     n['Industry for OJT']                || '',
        studentName:     n['Student Name']                     || '',
        enrolmentNo:     n['Enrolment No']                     || '',
        courseName:      n['students course name']             || '',
        courseCode:      n['Course Code']                      || '',
        courseStartDate: n['Course Start Date (DD-MM-YYYY)']   || '',
        courseEndDate:   n['Course End Date (DD-MM-YYYY)']     || '',
        sidhId:          n['SIDH Ragistration ID']             || '',
        ojtStatus:       n['OJT STATUS']                       || '',
        email:           n['Student Email']                    || '',
        dob:             n['Date Of Birth (DD-MM-YYYY)']       || '',
        mobileNumber:    n['Mobile Number']                    || '',
        aadharNo:        n['Aadhar No']                        || '',
        fathersName:     n['Fathers Name']                     || '',
        mothersName:     n['Mothers Name']                     || '',
        // ✅ Column P — "User Id " trimmed → "User Id"
        userId:          n['User Id']                          || '',
        password:        n['Passward']                         || '',
        result:          n['Result']                           || '',
        grade:           n['Grade']                            || '',
        // ✅ Column W — Remark (we mark "Received" here on scan)
        remark:          n['Remark']                           || '',
        // ✅ Columns V & W — written when certificate is scanned
        receivedDate:    n['Received Date']                    || '',
        receivedTime:    n['Received Time']                    || '',
      };
    });

    return { success: true, data, sheetName };
  } catch (err) {
    console.error('parseExcelFile error:', err);
    return { success: false, error: err.message };
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// EXPORT TO EXCEL
// Writes back ALL fields including updated Remark / Received Date / Time
// ─────────────────────────────────────────────────────────────────────────────
export const exportToExcel = async (students, fileName) => {
  try {
    const exportData = students.map((s) => ({
      'Industry for OJT':               s.industryOJT      || '',
      'Student Name':                   s.studentName      || '',
      'Enrolment No':                   s.enrolmentNo      || '',
      'students course name':           s.courseName       || '',
      'Course Code':                    s.courseCode       || '',
      'Course Start Date (DD-MM-YYYY)': s.courseStartDate  || '',
      'Course End Date (DD-MM-YYYY)':   s.courseEndDate    || '',
      'SIDH Ragistration ID':           s.sidhId           || '',
      'OJT STATUS':                     s.ojtStatus        || '',
      'Student Email':                  s.email            || '',
      'Date Of Birth (DD-MM-YYYY)':     s.dob              || '',
      'Mobile Number':                  s.mobileNumber     || '',
      'Aadhar No':                      s.aadharNo         || '',
      'Fathers Name':                   s.fathersName      || '',
      'Mothers Name':                   s.mothersName      || '',
      'User Id':                        s.userId           || '',
      'Passward':                       s.password         || '',
      'Result':                         s.result           || '',
      'Grade':                          s.grade            || '',
      // ✅ Column W — marked "Received" when scanned
      'Remark':                         s.remark           || '',
      'Received Date':                  s.receivedDate     || '',
      'Received Time':                  s.receivedTime     || '',
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);

    // Column widths
    ws['!cols'] = [
      { wch: 25 }, { wch: 25 }, { wch: 15 }, { wch: 30 }, { wch: 12 },
      { wch: 22 }, { wch: 22 }, { wch: 20 }, { wch: 12 }, { wch: 30 },
      { wch: 22 }, { wch: 15 }, { wch: 15 }, { wch: 20 }, { wch: 20 },
      { wch: 15 }, { wch: 12 }, { wch: 10 }, { wch: 8  }, { wch: 12 },
      { wch: 15 }, { wch: 15 },
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Certificates');

    const exportFileName = fileName
      ? `Updated_${fileName}`
      : `JainCert_Export_${new Date().toISOString().slice(0, 10)}.xlsx`;

    const base64 = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
    const exportPath = `${FileSystem.documentDirectory}${exportFileName}`;

    await FileSystem.writeAsStringAsync(exportPath, base64, {
      encoding: FileSystem.EncodingType.Base64,
    });

    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      await Sharing.shareAsync(exportPath, {
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        dialogTitle: 'Export Certificate Data',
      });
      return { success: true };
    } else {
      return { success: false, error: 'Sharing not available on this device' };
    }
  } catch (err) {
    console.error('exportToExcel error:', err);
    return { success: false, error: err.message };
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// FIND STUDENT BY BARCODE
// Checks userId (col P), enrolmentNo (col C), sidhId (col H)
// Both exact and partial matching — handles "24JCSV124535" vs "24JCSV124535"
// ─────────────────────────────────────────────────────────────────────────────
export const findStudentByBarcode = (students, barcode) => {
  if (!barcode) return null;

  const code = String(barcode).trim().toUpperCase();

  return (
    students.find((s) => {
      const userId    = String(s.userId     || '').trim().toUpperCase();
      const enrolment = String(s.enrolmentNo || '').trim().toUpperCase();
      const sidhId    = String(s.sidhId      || '').trim().toUpperCase();

      // 1️⃣ Exact match (fastest)
      if (code === userId)    return true;
      if (code === enrolment) return true;
      if (code === sidhId)    return true;

      // 2️⃣ Partial match (handles slight barcode variations)
      if (userId    && (code.includes(userId)    || userId.includes(code)))    return true;
      if (enrolment && (code.includes(enrolment) || enrolment.includes(code))) return true;
      if (sidhId    && (code.includes(sidhId)    || sidhId.includes(code)))    return true;

      return false;
    }) || null
  );
};