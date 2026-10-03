import * as XLSX from 'xlsx';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { validateStudentRows } from './studentImportValidation';

export { validateStudentRows };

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
//   Q  Passward (not retained by this app)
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

    const workbook = XLSX.read(fileContent, { type: 'base64', cellDates: true });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) return { success: false, error: 'The workbook does not contain a worksheet.' };
    const worksheet = workbook.Sheets[sheetName];
    const rawData = XLSX.utils.sheet_to_json(worksheet, { defval: '', raw: false });
    if (rawData.length === 0) return { success: false, error: 'The worksheet has no student rows.' };

    const normalizedRows = rawData.map((row) => {
      const headers = new Map(
        Object.entries(row).map(([key, value]) => [
          key.trim().toLowerCase().replace(/[^a-z0-9]/g, ''),
          typeof value === 'string' ? value.trim() : value,
        ])
      );
      const get = (...keys) => {
        for (const key of keys) {
          const value = headers.get(key);
          if (value !== undefined && value !== '') return value;
        }
        return '';
      };

      return {
        industryOJT: get('industryforojt', 'nameofinstitutionalclient', 'nameoftheinstitutionalclient', 'institutionalclient', 'company'),
        institutionalClient: get('nameofinstitutionalclient', 'nameoftheinstitutionalclient', 'institutionalclient', 'company'),
        studentName: get('studentname', 'name'),
        enrolmentNo: get('enrolmentno', 'enrollmentno', 'enrollmentnumber'),
        courseName: get('studentscoursename', 'coursename', 'course'),
        courseCode: get('coursecode'),
        courseStartDate: get('coursestartdateddmmyyyy', 'coursestartdate'),
        courseEndDate: get('courseenddateddmmyyyy', 'courseenddate'),
        sidhId: get('sidhragistrationid', 'sidhregistrationid', 'sidhid'),
        ojtStatus: get('ojtstatus'),
        email: get('studentemail', 'email'),
        dob: get('dateofbirthddmmyyyy', 'dateofbirth', 'dob'),
        mobileNumber: get('mobilenumber', 'mobile', 'phone'),
        aadharNo: get('aadharno', 'aadhaarno', 'aadhaarnumber'),
        fathersName: get('fathersname', 'fathername'),
        mothersName: get('mothersname', 'mothername'),
        userId: get('userid', 'studentid', 'usercode'),
        result: get('result'),
        grade: get('grade'),
        remark: get('remark', 'certificatestatus'),
        receivedDate: get('receiveddate'),
        receivedTime: get('receivedtime'),
      };
    });

    const headers = Object.keys(rawData[0]).map((key) =>
      key.trim().toLowerCase().replace(/[^a-z0-9]/g, '')
    );
    const hasIdentifierColumn = [
      'userid', 'studentid', 'usercode', 'enrolmentno', 'enrollmentno',
      'enrollmentnumber', 'sidhragistrationid', 'sidhregistrationid', 'sidhid',
    ].some((header) => headers.includes(header));
    if (!hasIdentifierColumn) {
      return { success: false, error: 'No User ID, enrolment number, or SIDH ID column was found.' };
    }

    return { success: true, data: normalizedRows, sheetName };
  } catch {
    return { success: false, error: 'The selected workbook could not be read.' };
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

    const safeFileName = String(fileName || '').replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_');
    const exportFileName = safeFileName
      ? `Updated_${safeFileName}`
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
  } catch {
    return { success: false, error: 'The workbook could not be exported.' };
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// FIND STUDENT BY BARCODE
// Checks userId (col P), enrolmentNo (col C), sidhId (col H)
// Both exact and partial matching — handles "24JCSV124535" vs "24JCSV124535"
// ─────────────────────────────────────────────────────────────────────────────
export const findStudentByBarcode = (students, barcode) => {
  const code = normalizeBarcode(barcode);
  if (!code || !Array.isArray(students)) return null;
  for (const field of ['userId', 'enrolmentNo', 'sidhId']) {
    const matching = students.filter((student) => normalizeBarcode(student[field]) === code);
    if (matching.length === 1) return matching[0];
    if (matching.length > 1) return null;
  }
  return null;
};