import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { getDatabase } from '../database/database';
import { listAllStudents } from '../database/studentsRepository';
import { parseExcelFile, validateStudentRows, exportToExcel } from '../utils/excelHelper';
import { COLORS, SHADOW, RADIUS } from '../utils/theme';

const ImportExcelScreen = ({ navigation }) => {
  const { importStudents, fileName, totalImported, totalScanned } = useApp();
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importStatus, setImportStatus] = useState(null);
  const [pendingImport, setPendingImport] = useState(null);

  const handleImport = async () => {
    try {
      setLoading(true);
      setImportStatus(null);
      setPendingImport(null);

      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/vnd.ms-excel',
          '*/*',
        ],
        copyToCacheDirectory: true,
      });

      if (result.canceled) {
        setLoading(false);
        return;
      }

      const asset = result.assets[0];
      const parsed = await parseExcelFile(asset.uri);

      if (!parsed.success) {
        setImportStatus({ type: 'error', message: `Failed to read file: ${parsed.error}` });
        setLoading(false);
        return;
      }

      if (!parsed.data || parsed.data.length === 0) {
        setImportStatus({ type: 'error', message: 'Excel file is empty or has no data rows.' });
        setLoading(false);
        return;
      }

      const validation = validateStudentRows(parsed.data);
      if (validation.validRows === 0) {
        setImportStatus({ type: 'error', message: 'No rows contain a usable barcode identifier.' });
        return;
      }
      setPendingImport({ data: parsed.data, name: asset.name, validation });
      setImportStatus({
        type: 'preview',
        message: `${validation.totalRows} rows detected · ${validation.validRows} valid · ${validation.duplicateRows} duplicates · ${validation.missingIdRows} missing IDs`,
      });
    } catch {
      setImportStatus({ type: 'error', message: 'The selected workbook could not be imported.' });
    } finally {
      setLoading(false);
    }
  };

  const confirmImport = () => {
    if (!pendingImport) return;
    Alert.alert(
      'Import student records?',
      'Existing records will be updated by User ID. Received certificate statuses will be preserved.',
      [
        { text: 'Cancel', style: 'cancel', onPress: () => setPendingImport(null) },
        {
          text: 'Import',
          onPress: async () => {
            try {
              setLoading(true);
              const summary = await importStudents(pendingImport.data, pendingImport.name);
              setImportStatus({
                type: 'success',
                message: `Imported ${summary.successfulRows} records. ${summary.duplicateRows} duplicates and ${summary.failedRows} invalid rows were skipped.`,
              });
              setPendingImport(null);
            } catch {
              setImportStatus({
                type: 'error',
                message: 'Import failed safely. The database transaction was rolled back.',
              });
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleExport = async () => {
    if (totalImported === 0) {
      Alert.alert('No Data', 'Please import student data first before exporting.');
      return;
    }
    try {
      setExporting(true);
      const database = await getDatabase();
      const allStudents = await listAllStudents(database);
      const result = await exportToExcel(allStudents, fileName);
      if (!result.success) {
        Alert.alert('Export Failed', result.error);
      }
    } catch {
      Alert.alert('Export Error', 'Student records could not be read for export.');
    } finally {
      setExporting(false);
    }
  };

  const columnHeaders = [
    'Student Name',
    'Enrolment No',
    'Course Name',
    'Institutional Client',
    'SIDH Registration ID',
    'Result',
    'Mobile Number',
    'Email',
    'Remark ✦',
    'Received Date ✦',
    'Received Time ✦',
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primaryDark} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Import Excel</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Import Card */}
        <View style={styles.importCard}>
          <View style={styles.importIconBg}>
            <MaterialCommunityIcons name="microsoft-excel" size={48} color="#1E7E34" />
          </View>
          <Text style={styles.importTitle}>Select Excel File</Text>
          <Text style={styles.importSubtitle}>
            Import .xlsx file containing student certificate data. Supported formats: Excel 2007+
          </Text>

          <TouchableOpacity
            style={[styles.importBtn, loading && styles.importBtnDisabled]}
            onPress={handleImport}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color={COLORS.white} size="small" />
            ) : (
              <MaterialCommunityIcons name="file-import" size={22} color={COLORS.white} />
            )}
            <Text style={styles.importBtnText}>
              {loading ? 'Reading File...' : 'Choose Excel File'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Status Message */}
        {importStatus && (
          <View
            style={[
              styles.statusCard,
              importStatus.type === 'success'
                ? styles.statusSuccess
                : importStatus.type === 'preview'
                  ? styles.statusPreview
                  : styles.statusError,
            ]}
          >
            <MaterialCommunityIcons
              name={importStatus.type === 'success' ? 'check-circle' : importStatus.type === 'preview' ? 'clipboard-check' : 'alert-circle'}
              size={22}
              color={importStatus.type === 'success' ? COLORS.success : importStatus.type === 'preview' ? COLORS.primary : COLORS.error}
            />
            <Text
              style={[
                styles.statusText,
                { color: importStatus.type === 'success' ? COLORS.success : importStatus.type === 'preview' ? COLORS.primary : COLORS.error },
              ]}
            >
              {importStatus.message}
            </Text>
          </View>
        )}

        {pendingImport && (
          <>
            {pendingImport.validation.issues.length > 0 && (
              <View style={styles.issueCard}>
                <Text style={styles.issueTitle}>Import issues</Text>
                {pendingImport.validation.issues.map((issue) => (
                  <Text key={issue} style={styles.issueText}>{issue}</Text>
                ))}
                {pendingImport.validation.totalRows - pendingImport.validation.issues.length > 0 &&
                  pendingImport.validation.issues.length === 20 && (
                    <Text style={styles.issueText}>Additional issues are not shown.</Text>
                  )}
              </View>
            )}
            <TouchableOpacity
              style={styles.confirmImportBtn}
              disabled={loading}
              onPress={confirmImport}
              accessibilityRole="button"
              accessibilityLabel={`Import ${pendingImport.validation.validRows} valid student rows`}
            >
              <MaterialCommunityIcons name="database-import" size={20} color={COLORS.white} />
              <Text style={styles.importBtnText}>Review and Import {pendingImport.validation.validRows} Records</Text>
            </TouchableOpacity>
          </>
        )}

        {/* Current File Info */}
        {fileName && (
          <View style={styles.fileInfoCard}>
            <View style={styles.fileInfoHeader}>
              <MaterialCommunityIcons name="file-excel" size={24} color="#1E7E34" />
              <Text style={styles.fileInfoTitle}>Loaded File</Text>
            </View>
            <Text style={styles.fileInfoName}>{fileName}</Text>
            <View style={styles.fileStatsRow}>
              <FileStatBadge label="Total Records" value={totalImported} color={COLORS.primary} />
              <FileStatBadge label="Scanned" value={totalScanned} color="#2E7D32" />
              <FileStatBadge label="Pending" value={totalImported - totalScanned} color="#F57F17" />
            </View>

            {/* Action buttons */}
            <View style={styles.actionRow}>
              <TouchableOpacity
                style={styles.actionBtn}
                onPress={() => navigation.navigate('Scanner')}
              >
                <MaterialCommunityIcons name="barcode-scan" size={18} color={COLORS.white} />
                <Text style={styles.actionBtnText}>Start Scanning</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionBtn, styles.exportBtn]}
                onPress={handleExport}
                disabled={exporting}
              >
                {exporting ? (
                  <ActivityIndicator color={COLORS.primary} size="small" />
                ) : (
                  <MaterialCommunityIcons name="file-export" size={18} color={COLORS.primary} />
                )}
                <Text style={[styles.actionBtnText, { color: COLORS.primary }]}>
                  {exporting ? 'Exporting...' : 'Export Updated'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Column Format Guide */}
        <View style={styles.formatCard}>
          <Text style={styles.formatTitle}>
            <MaterialCommunityIcons name="table-headers-eye" size={16} color={COLORS.primary} />
            {' '}Expected Column Format
          </Text>
          <Text style={styles.formatNote}>Columns marked ✦ are added automatically if missing</Text>
          {columnHeaders.map((col, i) => (
            <View key={i} style={styles.colRow}>
              <View style={[styles.colDot, { backgroundColor: i > 7 ? '#1E7E34' : COLORS.primary }]} />
              <Text style={styles.colName}>{col}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const FileStatBadge = ({ label, value, color }) => (
  <View style={styles.fileStatBadge}>
    <Text style={[styles.fileStatValue, { color }]}>{value}</Text>
    <Text style={styles.fileStatLabel}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.primary },
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { padding: 16, paddingBottom: 32 },

  header: {
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: COLORS.white },

  importCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xl,
    padding: 24,
    alignItems: 'center',
    ...SHADOW.md,
    marginBottom: 16,
  },
  importIconBg: {
    width: 88,
    height: 88,
    borderRadius: 24,
    backgroundColor: '#E8F5E9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  importTitle: { fontSize: 20, fontWeight: '700', color: COLORS.text, marginBottom: 8 },
  importSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  importBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.full,
    paddingVertical: 14,
    paddingHorizontal: 28,
    gap: 10,
    ...SHADOW.md,
  },
  importBtnDisabled: { opacity: 0.7 },
  importBtnText: { color: COLORS.white, fontSize: 16, fontWeight: '600' },

  statusCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: RADIUS.md,
    padding: 14,
    marginBottom: 16,
    gap: 10,
  },
  statusSuccess: { backgroundColor: COLORS.successLight },
  statusError: { backgroundColor: COLORS.errorLight },
  statusPreview: { backgroundColor: COLORS.accentLight },
  statusText: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '500' },
  confirmImportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 14,
    marginBottom: 16,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
  },
  issueCard: {
    padding: 14,
    marginBottom: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.warningLight,
  },
  issueTitle: { marginBottom: 6, color: COLORS.text, fontWeight: '700' },
  issueText: { marginTop: 3, color: COLORS.textSecondary, fontSize: 12 },

  fileInfoCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 18,
    marginBottom: 16,
    ...SHADOW.sm,
  },
  fileInfoHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  fileInfoTitle: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  fileInfoName: { fontSize: 15, fontWeight: '600', color: COLORS.text, marginBottom: 14 },
  fileStatsRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  fileStatBadge: {
    flex: 1,
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    padding: 12,
    alignItems: 'center',
  },
  fileStatValue: { fontSize: 20, fontWeight: '700', marginBottom: 2 },
  fileStatLabel: { fontSize: 10, color: COLORS.textSecondary, fontWeight: '500', textAlign: 'center' },

  actionRow: { flexDirection: 'row', gap: 10 },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    gap: 6,
  },
  exportBtn: { backgroundColor: COLORS.accentLight },
  actionBtnText: { color: COLORS.white, fontSize: 13, fontWeight: '600' },

  formatCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 18,
    ...SHADOW.sm,
  },
  formatTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: 6 },
  formatNote: { fontSize: 12, color: '#1E7E34', marginBottom: 14, fontStyle: 'italic' },
  colRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7, gap: 10, borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  colDot: { width: 8, height: 8, borderRadius: 4 },
  colName: { fontSize: 14, color: COLORS.text, fontWeight: '500' },
});

export default ImportExcelScreen;
