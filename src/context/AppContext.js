import React, { createContext, useContext, useState, useCallback } from 'react';

const AppContext = createContext(null);

export const AppProvider = ({ children }) => {
  const [students, setStudents] = useState([]);
  const [scannedCount, setScannedCount] = useState(0);
  const [duplicateCount, setDuplicateCount] = useState(0);
  const [fileName, setFileName] = useState(null);
  const [lastScanned, setLastScanned] = useState(null);

  const importStudents = useCallback((data, name) => {
    const normalized = data.map((row) => ({
      studentName:     row['Student Name']                    || row['student name']     || row['StudentName']     || '',
      enrolmentNo:     String(row['Enrolment No']             || row['Enrollment No']     || row['enrolment_no']    || row['EnrolmentNo'] || '').trim().toUpperCase(),
      courseName:      row['students course name']            || row['Course Name']       || row['CourseName']      || row['course']      || '',
      courseCode:      row['Course Code']                     || row['CourseCode']        || row['course_code']    || '',
      courseStartDate: row['Course Start Date (DD-MM-YYYY)'] || row['course_start']      || '',
      courseEndDate:   row['Course End Date (DD-MM-YYYY)']   || row['course_end']        || '',
      industryOJT:     row['Industry for OJT']                || row['Industry']          || row['industry']       || '',
      ojtStatus:       row['OJT STATUS']                      || row['OJT Status']        || row['ojt_status']     || '',
      institutionalClient: row['Name of the Institutional Client'] || row['Company']    || row['Institution']    || '',
      sidhId:          String(row['SIDH Ragistration ID']    || row['SIDH Registration ID'] || row['SIDHId'] || row['sidh_id'] || '').trim().toUpperCase(),
      userId:          String(row['User Id']                  || row['UserID']            || row['user_id']        || '').trim().toUpperCase(),
      password:        row['Passward']                       || row['Password']          || row['password']       || '',
      result:          row['Result']                         || row['result']            || '',
      grade:           row['Grade']                          || row['grade']             || '',
      remark:          row['Remark']                         || row['remark']            || '',
      aadharNo:        String(row['Aadhar No']               || row['AadharNo']         || row['aadhar']         || '').trim(),
      fathersName:     row['Fathers Name']                   || row['Father Name']      || row['father_name']    || '',
      mothersName:     row['Mothers Name']                   || row['Mother Name']      || row['mother_name']    || '',
      dob:             row['Date Of Birth (DD-MM-YYYY)']     || row['DOB']              || row['dob']            || '',
      mobileNumber:    String(row['Mobile Number']           || row['Mobile']           || row['Phone']          || '').trim(),
      email:           row['Student Email']                 || row['Email']            || row['email']          || '',
      receivedDate:    row['Received Date']                  || '',
      receivedTime:    row['Received Time']                  || '',
    }));
    setStudents(normalized);
    setScannedCount(0);
    setDuplicateCount(0);
    setFileName(name);
  }, []);

  const markReceived = useCallback((identifier) => {
    let found = false;
    let alreadyReceived = false;
    let studentData = null;
    // Normalize identifier for comparison (uppercase)
    const normalizedId = String(identifier || '').trim().toUpperCase();
    setStudents((prev) => {
      return prev.map((s) => {
        // Check against userId, enrolmentNo, AND sidhId (all stored uppercase)
        const userIdMatch    = s.userId    && s.userId.toUpperCase()    === normalizedId;
        const enrolmentMatch = s.enrolmentNo && s.enrolmentNo.toUpperCase() === normalizedId;
        const sidhMatch      = s.sidhId    && s.sidhId.toUpperCase()    === normalizedId;
        const matches = userIdMatch || enrolmentMatch || sidhMatch;
        if (matches) {
          found = true;
          if (s.remark === 'Received') {
            alreadyReceived = true;
            studentData = { ...s };
            return s;
          }
          const now = new Date();
          const date = now.toLocaleDateString('en-IN');
          const time = now.toLocaleTimeString('en-IN');
          studentData = { ...s, remark: 'Received', receivedDate: date, receivedTime: time };
          return studentData;
        }
        return s;
      });
    });

    return { found, alreadyReceived, studentData };
  }, []);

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
