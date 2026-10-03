import React, { useCallback, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  FlatList,
  StatusBar,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useApp } from '../context/AppContext';
import { getDatabase } from '../database/database';
import { searchStudents } from '../database/studentsRepository';
import { COLORS, SHADOW, RADIUS } from '../utils/theme';
import { maskEmail, maskMobileNumber } from '../utils/privacy';

const StudentResultScreen = ({ navigation }) => {
  const { totalImported } = useApp();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState(null);
  const offset = useRef(0);
  const hasMoreRef = useRef(true);
  const loadingMoreRef = useRef(false);
  const requestId = useRef(0);

  const loadPage = useCallback(async (reset, activeRequest) => {
    if (!reset && (!hasMoreRef.current || loadingMoreRef.current)) return;
    if (!reset) {
      loadingMoreRef.current = true;
      setLoadingMore(true);
    }
    try {
      const database = await getDatabase();
      const pageOffset = reset ? 0 : offset.current;
      const page = await searchStudents(database, search, 'ALL', 50, pageOffset);
      if (activeRequest !== requestId.current) return;
      setRecords((current) => reset ? page : [...current, ...page]);
      offset.current = pageOffset + page.length;
      hasMoreRef.current = page.length === 50;
      setHasMore(hasMoreRef.current);
      setError(null);
    } catch {
      if (activeRequest === requestId.current) {
        setError('Student records could not be loaded. Please retry.');
      }
    } finally {
      if (activeRequest === requestId.current) {
        loadingMoreRef.current = false;
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [search]);

  useFocusEffect(useCallback(() => {
    const activeRequest = ++requestId.current;
    setLoading(true);
    setError(null);
    setRecords([]);
    offset.current = 0;
    hasMoreRef.current = true;
    setHasMore(true);
    const timer = setTimeout(() => loadPage(true, activeRequest), 250);
    return () => clearTimeout(timer);
  }, [loadPage]));

  const loadMore = () => {
    if (!loading && hasMore) loadPage(false, requestId.current);
  };

  const renderItem = ({ item }) => (
    <TouchableOpacity
      style={styles.listItem}
      onPress={() => setSelected(item)}
      activeOpacity={0.8}
    >
      <View
        style={[
          styles.listStatus,
          { backgroundColor: item.remark === 'Received' ? COLORS.successLight : '#FFF3E0' },
        ]}
      >
        <MaterialCommunityIcons
          name={item.remark === 'Received' ? 'check' : 'clock-outline'}
          size={15}
          color={item.remark === 'Received' ? COLORS.success : '#E65100'}
        />
      </View>
      <View style={styles.listInfo}>
        <Text style={styles.listName} numberOfLines={1}>{item.studentName || 'N/A'}</Text>
        <Text style={styles.listMeta}>{item.enrolmentNo} · {item.courseName}</Text>
      </View>
      <MaterialCommunityIcons name="chevron-right" size={20} color={COLORS.textLight} />
    </TouchableOpacity>
  );

  if (selected) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.primaryDark} />
        <View style={styles.header}>
          <TouchableOpacity onPress={() => setSelected(null)} style={styles.backBtn}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Student Details</Text>
          <View style={{ width: 40 }} />
        </View>
        <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
          <StudentCard student={selected} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primaryDark} />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Student Records</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.container}>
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

        <Text style={styles.resultCount}>
          {search ? `${records.length} matching records loaded` : `Showing ${records.length} of ${totalImported}`}
        </Text>
        {error ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>{error}</Text>
            <TouchableOpacity onPress={() => loadPage(true, requestId.current)}>
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : loading && records.length === 0 ? (
          <View style={styles.empty}><Text style={styles.emptyText}>Loading students…</Text></View>
        ) : (
          <FlatList
            data={records}
            renderItem={renderItem}
            keyExtractor={(item) => String(item.id)}
            ItemSeparatorComponent={() => <View style={{ height: 6 }} />}
            contentContainerStyle={{ padding: 12, paddingTop: 4, flexGrow: records.length ? 0 : 1 }}
            showsVerticalScrollIndicator={false}
            onEndReached={loadMore}
            onEndReachedThreshold={0.4}
            ListEmptyComponent={
              <View style={styles.empty}>
                <MaterialCommunityIcons name="account-search" size={60} color={COLORS.textLight} />
                <Text style={styles.emptyText}>No students found</Text>
              </View>
            }
            ListFooterComponent={loadingMore ? <Text style={styles.emptyText}>Loading more…</Text> : null}
          />
        )}
      </View>
    </SafeAreaView>
  );
};

const StudentCard = ({ student }) => {
  const isReceived = student.remark === 'Received';
  const fields = [
    { label: 'Student Name', value: student.studentName, icon: 'account' },
    { label: 'Enrolment No', value: student.enrolmentNo, icon: 'identifier' },
    { label: 'Course', value: student.courseName, icon: 'school' },
    { label: 'Institution / Company', value: student.institutionalClient, icon: 'domain' },
    { label: 'SIDH Registration ID', value: student.sidhId, icon: 'card-account-details' },
    { label: 'Result', value: student.result, icon: 'trophy' },
    { label: 'User ID', value: student.userId, icon: 'identifier' },
    { label: 'Mobile', value: maskMobileNumber(student.mobileNumber), icon: 'phone' },
    { label: 'Email', value: maskEmail(student.email), icon: 'email' },
    { label: 'Aadhaar', value: student.aadharNo, icon: 'shield-lock' },
  ];

  return (
    <View>
      {/* Status banner */}
      <View style={[styles.statusBanner, { backgroundColor: isReceived ? COLORS.successLight : '#FFF3E0' }]}>
        <MaterialCommunityIcons
          name={isReceived ? 'check-circle' : 'clock-outline'}
          size={32}
          color={isReceived ? COLORS.success : '#E65100'}
        />
        <View style={{ flex: 1 }}>
          <Text style={[styles.statusLabel, { color: isReceived ? COLORS.success : '#E65100' }]}>
            {isReceived ? 'Certificate Received' : 'Pending'}
          </Text>
          {isReceived && student.receivedDate ? (
            <Text style={styles.statusTime}>
              {student.receivedDate} at {student.receivedTime}
            </Text>
          ) : null}
        </View>
      </View>

      {/* Info card */}
      <View style={styles.detailCard}>
        {fields.map((f, i) => (
          <View key={i} style={[styles.detailRow, i < fields.length - 1 && styles.detailRowBorder]}>
            <View style={styles.detailIconBg}>
              <MaterialCommunityIcons name={f.icon} size={18} color={COLORS.primary} />
            </View>
            <View style={styles.detailText}>
              <Text style={styles.detailLabel}>{f.label}</Text>
              <Text style={styles.detailValue}>{f.value || '—'}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.primary },
  container: { flex: 1, backgroundColor: COLORS.background },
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

  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.md,
    margin: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
    ...SHADOW.sm,
  },
  searchInput: { flex: 1, fontSize: 14, color: COLORS.text },
  resultCount: { fontSize: 12, color: COLORS.textSecondary, marginLeft: 14, marginBottom: 4 },

  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.md,
    padding: 12,
    gap: 10,
    ...SHADOW.sm,
  },
  listStatus: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listInfo: { flex: 1 },
  listName: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  listMeta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },

  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60 },
  emptyText: { fontSize: 15, color: COLORS.textSecondary, marginTop: 12 },
  retryText: { marginTop: 14, color: COLORS.primary, fontWeight: '700' },

  // Detail card styles
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.lg,
    padding: 18,
    marginBottom: 16,
    gap: 14,
  },
  statusLabel: { fontSize: 17, fontWeight: '700' },
  statusTime: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },

  detailCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    ...SHADOW.md,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 12,
  },
  detailRowBorder: { borderBottomWidth: 1, borderBottomColor: COLORS.divider },
  detailIconBg: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailText: { flex: 1 },
  detailLabel: { fontSize: 11, color: COLORS.textSecondary, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 2 },
  detailValue: { fontSize: 14, color: COLORS.text, fontWeight: '500' },
});

export default StudentResultScreen;
