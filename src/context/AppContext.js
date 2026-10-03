import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getDatabase } from '../database/database';
import { getScanCounts, recordScan, undoScan } from '../database/scansRepository';
import {
  getStudentCounts,
  importStudents as persistStudents,
  listStudents,
} from '../database/studentsRepository';
import { getSetting } from '../database/settingsRepository';

const AppContext = createContext(null);

export const AppProvider = ({ children }) => {
  const [students, setStudents] = useState([]);
  const [fileName, setFileName] = useState(null);
  const [scannedCount, setScannedCount] = useState(0);
  const [duplicateCount, setDuplicateCount] = useState(0);
  const [totalImported, setTotalImported] = useState(0);
  const [totalScanned, setTotalScanned] = useState(0);
  const [isReady, setIsReady] = useState(false);
  const [initializationError, setInitializationError] = useState(null);

  const refreshStats = useCallback(async (database) => {
    const [studentCounts, scanCounts] = await Promise.all([
      getStudentCounts(database),
      getScanCounts(database),
    ]);
    setTotalImported(studentCounts.total);
    setTotalScanned(studentCounts.received);
    setScannedCount(scanCounts.successful);
    setDuplicateCount(scanCounts.duplicates);
  }, []);

  const refresh = useCallback(async () => {
    const database = await getDatabase();
    const [records, savedFileName] = await Promise.all([
      listStudents(database, 100, 0),
      getSetting(database, 'last_import_filename'),
    ]);
    setStudents(records);
    await refreshStats(database);
    setFileName(savedFileName);
  }, [refreshStats]);

  useEffect(() => {
    let mounted = true;
    const initialize = async () => {
      try {
        await getDatabase();
        if (mounted) await refresh();
      } catch (error) {
        if (__DEV__) console.error('Database initialization failed', error);
        if (mounted) {
          setInitializationError({
            code: error.code || 'DATABASE_OPEN_FAILED',
            message: error.message || 'The local database could not be opened.',
          });
        }
      } finally {
        if (mounted) setIsReady(true);
      }
    };
    initialize();
    return () => {
      mounted = false;
    };
  }, [refresh]);

  const importStudents = useCallback(
    async (data, name) => {
      const database = await getDatabase();
      const summary = await persistStudents(database, data, name || 'Imported workbook');
      await refresh();
      return summary;
    },
    [refresh]
  );

  const markReceived = useCallback(
    async (barcode) => {
      const database = await getDatabase();
      const result = await recordScan(database, barcode);
      if (result.student && result.status === 'SUCCESS') {
        setStudents((current) => current.map((student) =>
          student.id === result.student.id ? result.student : student
        ));
      }
      await refreshStats(database);
      return {
        ...result,
        found: result.status === 'SUCCESS' || result.status === 'DUPLICATE',
        alreadyReceived: result.status === 'DUPLICATE',
        studentData: result.student,
      };
    },
    [refreshStats]
  );

  const undoLastScan = useCallback(
    async (scanId) => {
      const database = await getDatabase();
      const student = await undoScan(database, scanId);
      if (!student) return false;
      setStudents((current) => current.map((item) => item.id === student.id ? student : item));
      await refreshStats(database);
      return true;
    },
    [refreshStats]
  );

  const reloadStudents = useCallback(async () => {
    try {
      setInitializationError(null);
      await refresh();
    } catch (error) {
      if (__DEV__) console.error('Database retry failed', error);
      setInitializationError({
        code: error.code || 'DATABASE_OPEN_FAILED',
        message: error.message || 'The local database could not be opened.',
      });
    }
  }, [refresh]);

  return (
    <AppContext.Provider
      value={{
        students,
        fileName,
        scannedCount,
        duplicateCount,
        totalImported,
        totalScanned,
        pending: totalImported - totalScanned,
        isReady,
        initializationError,
        importStudents,
        markReceived,
        undoLastScan,
        reloadStudents,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within AppProvider');
  return context;
};
