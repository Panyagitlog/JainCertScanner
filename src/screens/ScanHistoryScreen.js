import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getDatabase } from '../database/database';
import { getRecentScans } from '../database/scansRepository';
import { COLORS, RADIUS } from '../utils/theme';

const PAGE_SIZE = 50;
const FILTERS = [
  { label: 'All', value: 'ALL' },
  { label: 'Received', value: 'SUCCESS' },
  { label: 'Duplicate', value: 'DUPLICATE' },
  { label: 'Not found', value: 'NOT_FOUND' },
  { label: 'Invalid', value: 'INVALID' },
];

const STATUS_COLORS = {
  SUCCESS: COLORS.success,
  DUPLICATE: COLORS.error,
  NOT_FOUND: COLORS.warning,
  INVALID: COLORS.error,
  UNDONE: COLORS.primary,
};

export default function ScanHistoryScreen({ navigation }) {
  const [filter, setFilter] = useState('ALL');
  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async (reset = false) => {
    if ((!reset && (!hasMore || loadingMore)) || (reset && loading)) return;
    reset ? setLoading(true) : setLoadingMore(true);
    setError(null);
    try {
      const database = await getDatabase();
      const offset = reset ? 0 : scans.length;
      const result = await getRecentScans(database, PAGE_SIZE, offset, filter);
      setScans((current) => reset ? result : [...current, ...result]);
      setHasMore(result.length === PAGE_SIZE);
    } catch {
      setError('Scan history could not be loaded. Retry to continue.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [filter, hasMore, loading, loadingMore, scans.length]);

  useFocusEffect(
    useCallback(() => {
      setScans([]);
      setHasMore(true);
      load(true);
    }, [filter])
  );

  const renderScan = ({ item }) => (
    <View style={styles.scanCard}>
      <View style={[styles.statusIcon, { backgroundColor: `${STATUS_COLORS[item.scan_status]}18` }]}>
        <MaterialCommunityIcons
          name={item.scan_status === 'SUCCESS' ? 'check-circle' : item.scan_status === 'UNDONE' ? 'undo' : 'alert-circle'}
          size={21}
          color={STATUS_COLORS[item.scan_status]}
        />
      </View>
      <View style={styles.scanDetails}>
        <Text style={styles.studentName} numberOfLines={1}>
          {item.student_name || 'Student not identified'}
        </Text>
        <Text style={styles.identifier} numberOfLines={1}>
          {item.user_id || item.enrollment_no || item.barcode}
        </Text>
        <Text style={styles.date}>{new Date(item.scanned_at).toLocaleString()}</Text>
      </View>
      <Text style={[styles.status, { color: STATUS_COLORS[item.scan_status] }]}>
        {item.scan_status.replace('_', ' ')}
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primaryDark} />
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Scan History</Text>
        <View style={styles.backButton} />
      </View>

      <View style={styles.filters}>
        {FILTERS.map((item) => (
          <TouchableOpacity
            key={item.value}
            onPress={() => setFilter(item.value)}
            style={[styles.filterChip, filter === item.value && styles.activeFilter]}
            accessibilityRole="button"
            accessibilityState={{ selected: filter === item.value }}
          >
            <Text style={[styles.filterText, filter === item.value && styles.activeFilterText]}>
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {error ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>{error}</Text>
          <TouchableOpacity onPress={() => load(true)} style={styles.retryButton}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : loading ? (
        <ActivityIndicator style={styles.loader} size="large" color={COLORS.primary} />
      ) : (
        <FlatList
          data={scans}
          renderItem={renderScan}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={scans.length ? styles.list : styles.empty}
          onEndReached={() => load(false)}
          onEndReachedThreshold={0.4}
          ListEmptyComponent={<Text style={styles.emptyText}>No scans recorded for this filter.</Text>}
          ListFooterComponent={loadingMore ? <ActivityIndicator color={COLORS.primary} /> : null}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.primary },
  header: {
    minHeight: 56, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingHorizontal: 14,
  },
  backButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { color: COLORS.white, fontSize: 18, fontWeight: '700' },
  filters: {
    flexDirection: 'row', flexWrap: 'wrap', gap: 8,
    paddingHorizontal: 14, paddingVertical: 12, backgroundColor: COLORS.background,
  },
  filterChip: {
    paddingVertical: 8, paddingHorizontal: 12, borderRadius: RADIUS.full,
    backgroundColor: COLORS.white,
  },
  activeFilter: { backgroundColor: COLORS.primary },
  filterText: { color: COLORS.textSecondary, fontSize: 12, fontWeight: '600' },
  activeFilterText: { color: COLORS.white },
  list: { padding: 12, backgroundColor: COLORS.background },
  scanCard: {
    flexDirection: 'row', alignItems: 'center', gap: 10, padding: 13,
    marginBottom: 8, borderRadius: RADIUS.md, backgroundColor: COLORS.white,
  },
  statusIcon: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 19 },
  scanDetails: { flex: 1 },
  studentName: { color: COLORS.text, fontSize: 14, fontWeight: '700' },
  identifier: { marginTop: 2, color: COLORS.textSecondary, fontSize: 12 },
  date: { marginTop: 3, color: COLORS.textLight, fontSize: 11 },
  status: { fontSize: 10, fontWeight: '700' },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: COLORS.background },
  emptyText: { color: COLORS.textSecondary, textAlign: 'center' },
  loader: { flex: 1 },
  retryButton: { marginTop: 12, padding: 12, borderRadius: RADIUS.md, backgroundColor: COLORS.primary },
  retryText: { color: COLORS.white, fontWeight: '700' },
});
