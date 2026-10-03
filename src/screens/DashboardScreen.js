import React, { useCallback, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useApp } from '../context/AppContext';
import { getDatabase } from '../database/database';
import { listAllStudents, searchStudents } from '../database/studentsRepository';
import { exportToExcel } from '../utils/excelHelper';
import { COLORS, SHADOW, RADIUS } from '../utils/theme';

const TABS = ['Overview', 'Received', 'Pending', 'All'];

const DashboardScreen = ({ navigation }) => {
  const { fileName, totalImported, totalScanned, pending, duplicateCount } = useApp();
  const [activeTab, setActiveTab] = useState('Overview');
  const [search, setSearch] = useState('');
  const [exporting, setExporting] = useState(false);
  const [records, setRecords] = useState([]);
  const [loadingRecords, setLoadingRecords] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [recordsError, setRecordsError] = useState(null);
  const offset = useRef(0);
  const hasMoreRef = useRef(true);
  const loadingMoreRef = useRef(false);
  const requestId = useRef(0);

  const handleExport = async () => {
    if (totalImported === 0) {
      Alert.alert('No Data', 'Import student data first.');
      return;
    }
    try {
      setExporting(true);
      const database = await getDatabase();
      const allStudents = await listAllStudents(database);
      const result = await exportToExcel(allStudents, fileName);
      if (!result.success) Alert.alert('Export Failed', result.error);
    } catch {
      Alert.alert('Export Failed', 'Student records could not be read for export.');
    } finally {
      setExporting(false);
    }
  };

  const loadPage = useCallback(async (reset, activeRequest) => {
    if (!reset && (!hasMoreRef.current || loadingMoreRef.current)) return;
    if (reset) setLoadingRecords(true);
    else {
      loadingMoreRef.current = true;
      setLoadingMore(true);
    }
    const status = activeTab === 'Received' ? 'RECEIVED' : activeTab === 'Pending' ? 'PENDING' : 'ALL';
    try {
      const database = await getDatabase();
      const pageOffset = reset ? 0 : offset.current;
      const page = await searchStudents(database, search, status, 50, pageOffset);
      if (activeRequest !== requestId.current) return;
      setRecords((current) => reset ? page : [...current, ...page]);
      offset.current = pageOffset + page.length;
      hasMoreRef.current = page.length === 50;
      setHasMore(hasMoreRef.current);
      setRecordsError(null);
    } catch {
      if (activeRequest === requestId.current) {
        setRecordsError('Student records could not be loaded.');
      }
    } finally {
      if (activeRequest === requestId.current) {
        loadingMoreRef.current = false;
        setLoadingRecords(false);
        setLoadingMore(false);
      }
    }
  }, [activeTab, search]);

  useFocusEffect(useCallback(() => {
    const activeRequest = ++requestId.current;
    setRecords([]);
    setLoadingRecords(true);
    setRecordsError(null);
    offset.current = 0;
    hasMoreRef.current = true;
    setHasMore(true);
    const timer = setTimeout(() => loadPage(true, activeRequest), 250);
    return () => clearTimeout(timer);
  }, [loadPage]));

  const loadMore = () => {
    if (!loadingRecords && hasMore) loadPage(false, requestId.current);
  };

  const pct = totalImported > 0 ? (totalScanned / totalImported) * 100 : 0;

  const renderStudent = ({ item }) => (
    <View style={styles.studentRow}>
      <View
        style={[
          styles.studentStatus,
          { backgroundColor: item.remark === 'Received' ? COLORS.successLight : COLORS.errorLight },
        ]}
      >
        <MaterialCommunityIcons
          name={item.remark === 'Received' ? 'check' : 'clock-outline'}
          size={14}
          color={item.remark === 'Received' ? COLORS.success : COLORS.error}
        />
      </View>
      <View style={styles.studentInfo}>
        <Text style={styles.studentName} numberOfLines={1}>{item.studentName || 'N/A'}</Text>
        <Text style={styles.studentMeta}>
          {item.enrolmentNo} · {item.courseName}
        </Text>
        {item.remark === 'Received' && item.receivedDate ? (
          <Text style={styles.studentTime}>
            {item.receivedDate} at {item.receivedTime}
          </Text>
        ) : null}
      </View>
      <View
        style={[
          styles.remarkBadge,
          { backgroundColor: item.remark === 'Received' ? COLORS.successLight : '#FFF3E0' },
        ]}
      >
        <Text
          style={[
            styles.remarkText,
            { color: item.remark === 'Received' ? COLORS.success : '#E65100' },
          ]}
        >
          {item.remark === 'Received' ? 'Received' : 'Pending'}
        </Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primaryDark} />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Dashboard</Text>
        <TouchableOpacity style={styles.exportHeaderBtn} onPress={handleExport} disabled={exporting}>
          {exporting ? (
            <ActivityIndicator color={COLORS.white} size="small" />
          ) : (
            <MaterialCommunityIcons name="file-export" size={22} color={COLORS.white} />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        stickyHeaderIndices={[2]}
      >
        {/* Overview Stats */}
        <View style={styles.statsGrid}>
          <StatTile label="Total Imported" value={totalImported} icon="database-import" color={COLORS.primary} bgColor={COLORS.accentLight} />
          <StatTile label="Total Scanned" value={totalScanned} icon="barcode-scan" color="#2E7D32" bgColor={COLORS.successLight} />
          <StatTile label="Pending" value={pending} icon="clock-outline" color="#F57F17" bgColor="#FFF3E0" />
          <StatTile label="Duplicates" value={duplicateCount} icon="content-copy" color={COLORS.error} bgColor={COLORS.errorLight} />
        </View>

        {/* Progress Bar */}
        <View style={styles.progressCard}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressLabel}>Completion Rate</Text>
            <Text style={styles.progressPct}>{pct.toFixed(1)}%</Text>
          </View>
          <View style={styles.progressBg}>
            <View style={[styles.progressFill, { width: `${pct}%` }]} />
          </View>
          <Text style={styles.progressSub}>
            {totalScanned} of {totalImported} certificates received
          </Text>
        </View>

        {/* Tabs */}
        <View style={styles.tabsWrapper}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
            {TABS.map((tab) => (
              <TouchableOpacity
                key={tab}
                style={[styles.tab, activeTab === tab && styles.tabActive]}
                onPress={() => setActiveTab(tab)}
              >
                <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
                  {tab}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Search + List */}
        {activeTab !== 'Overview' && (
          <View style={styles.listSection}>
            <View style={styles.searchBar}>
              <MaterialCommunityIcons name="magnify" size={20} color={COLORS.textSecondary} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search name, ID, mobile, company, or course..."
                placeholderTextColor={COLORS.textLight}
                value={search}
                onChangeText={setSearch}
              />
              {search ? (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <MaterialCommunityIcons name="close-circle" size={18} color={COLORS.textSecondary} />
                </TouchableOpacity>
              ) : null}
            </View>

            <Text style={styles.listCount}>
              {records.length} record{records.length !== 1 ? 's' : ''} loaded
            </Text>

            {recordsError ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>{recordsError}</Text>
                <TouchableOpacity onPress={() => loadPage(true, requestId.current)}>
                  <Text style={styles.loadMoreText}>Retry</Text>
                </TouchableOpacity>
              </View>
            ) : loadingRecords && records.length === 0 ? (
              <View style={styles.emptyState}><ActivityIndicator color={COLORS.primary} /></View>
            ) : records.length === 0 ? (
              <View style={styles.emptyState}>
                <MaterialCommunityIcons name="database-off" size={48} color={COLORS.textLight} />
                <Text style={styles.emptyText}>No records found</Text>
              </View>
            ) : (
              <>
                {records.map((item) => (
                  <View key={item.id}>
                    {renderStudent({ item })}
                    <View style={styles.separator} />
                  </View>
                ))}
                {hasMore && (
                  <TouchableOpacity style={styles.loadMoreButton} onPress={loadMore} disabled={loadingMore}>
                    {loadingMore
                      ? <ActivityIndicator color={COLORS.primary} />
                      : <Text style={styles.loadMoreText}>Load more records</Text>}
                  </TouchableOpacity>
                )}
              </>
            )}
          </View>
        )}

        {/* Export Button */}
        <TouchableOpacity style={styles.exportBtn} onPress={handleExport} disabled={exporting || totalImported === 0}>
          {exporting ? (
            <ActivityIndicator color={COLORS.white} size="small" />
          ) : (
            <MaterialCommunityIcons name="file-excel" size={22} color={COLORS.white} />
          )}
          <Text style={styles.exportBtnText}>
            {exporting ? 'Exporting...' : 'Export Updated Excel File'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const StatTile = ({ label, value, icon, color, bgColor }) => (
  <View style={[styles.statTile, { backgroundColor: COLORS.white }]}>
    <View style={[styles.statIconBg, { backgroundColor: bgColor }]}>
      <MaterialCommunityIcons name={icon} size={22} color={color} />
    </View>
    <Text style={[styles.statValue, { color }]}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.primary },
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { paddingBottom: 32 },

  header: {
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  exportHeaderBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: COLORS.white },

  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 12,
    gap: 10,
  },
  statTile: {
    width: '47%',
    borderRadius: RADIUS.lg,
    padding: 16,
    alignItems: 'flex-start',
    ...SHADOW.sm,
    flex: 1,
    minWidth: '45%',
  },
  statIconBg: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  statValue: { fontSize: 26, fontWeight: '800', marginBottom: 2 },
  statLabel: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '500' },

  progressCard: {
    backgroundColor: COLORS.white,
    marginHorizontal: 12,
    borderRadius: RADIUS.lg,
    padding: 18,
    marginBottom: 8,
    ...SHADOW.sm,
  },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  progressLabel: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  progressPct: { fontSize: 15, fontWeight: '800', color: COLORS.primary },
  progressBg: { height: 10, backgroundColor: COLORS.border, borderRadius: 5, overflow: 'hidden', marginBottom: 8 },
  progressFill: { height: '100%', backgroundColor: COLORS.primary, borderRadius: 5 },
  progressSub: { fontSize: 12, color: COLORS.textSecondary },

  tabsWrapper: { backgroundColor: COLORS.background, paddingVertical: 4 },
  tabs: { paddingHorizontal: 12, gap: 8, paddingVertical: 8 },
  tab: {
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  tabText: { fontSize: 14, fontWeight: '600', color: COLORS.textSecondary },
  tabTextActive: { color: COLORS.white },

  listSection: { padding: 12 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
    marginBottom: 10,
    ...SHADOW.sm,
  },
  searchInput: { flex: 1, fontSize: 14, color: COLORS.text },
  listCount: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 8, marginLeft: 2 },

  studentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 10,
  },
  studentStatus: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studentInfo: { flex: 1 },
  studentName: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  studentMeta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  studentTime: { fontSize: 11, color: COLORS.success, marginTop: 2 },
  remarkBadge: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: RADIUS.sm,
  },
  remarkText: { fontSize: 11, fontWeight: '700' },
  separator: { height: 6 },
  loadMoreButton: { alignItems: 'center', padding: 12 },
  loadMoreText: { color: COLORS.primary, fontWeight: '700' },

  emptyState: { alignItems: 'center', paddingVertical: 32 },
  emptyText: { fontSize: 15, color: COLORS.textSecondary, marginTop: 12 },

  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: RADIUS.lg,
    paddingVertical: 16,
    gap: 10,
    ...SHADOW.md,
  },
  exportBtnText: { color: COLORS.white, fontSize: 16, fontWeight: '700' },
});

export default DashboardScreen;
