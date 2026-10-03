import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  Image,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { COLORS, SHADOW, RADIUS } from '../utils/theme';
import { SafeAreaView } from 'react-native-safe-area-context';

const HomeScreen = ({ navigation }) => {
  const { totalImported, totalScanned, pending, fileName } = useApp();
  const { signOut } = useAuth();

  const menuItems = [
    {
      id: 'import',
      title: 'Import Excel',
      subtitle: 'Load student certificate data',
      icon: 'microsoft-excel',
      color: '#1E7E34',
      bgColor: '#E8F5E9',
      screen: 'ImportExcel',
    },
    {
      id: 'scan',
      title: 'Scan Barcode',
      subtitle: 'Scan certificate barcodes',
      icon: 'barcode-scan',
      color: COLORS.primary,
      bgColor: COLORS.accentLight,
      screen: 'Scanner',
    },
    {
      id: 'dashboard',
      title: 'Dashboard',
      subtitle: 'View statistics & reports',
      icon: 'chart-bar',
      color: '#7B1FA2',
      bgColor: '#F3E5F5',
      screen: 'Dashboard',
    },
    {
      id: 'search',
      title: 'Student Records',
      subtitle: 'Search student information',
      icon: 'account-search',
      color: '#5D4037',
      bgColor: '#EFEBE9',
      screen: 'StudentResult',
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primaryDark} />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View style={styles.logoContainer}>
              <Image source={require('../../assets/logo.png')} style={{ width: 40, height: 40 }} resizeMode="contain" />
            </View>
            <View style={styles.headerText}>
              <Text style={styles.headerTitle}>Jain Certificate</Text>
              <Text style={styles.headerSubtitle}>Dev.Pranav Phalke</Text>
            </View>
            <TouchableOpacity onPress={signOut} accessibilityRole="button" accessibilityLabel="Sign out">
              <MaterialCommunityIcons name="logout" size={26} color={COLORS.white} />
            </TouchableOpacity>
          </View>

          {fileName && (
            <View style={styles.fileIndicator}>
              <MaterialCommunityIcons name="file-excel" size={16} color={COLORS.accentLight} />
              <Text style={styles.fileIndicatorText} numberOfLines={1}>
                {fileName}
              </Text>
            </View>
          )}
        </View>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <StatCard label="Total" value={totalImported} icon="database" color={COLORS.primary} />
          <StatCard label="Scanned" value={totalScanned} icon="check-circle" color="#2E7D32" />
          <StatCard label="Pending" value={pending} icon="clock-outline" color="#F57F17" />
        </View>

        {/* Quick Scan CTA */}
        {totalImported > 0 && (
          <TouchableOpacity
            style={styles.scanCTA}
            onPress={() => navigation.navigate('Scanner')}
            activeOpacity={0.85}
          >
            <MaterialCommunityIcons name="barcode-scan" size={28} color={COLORS.white} />
            <Text style={styles.scanCTAText}>Start Scanning Certificates</Text>
            <MaterialCommunityIcons name="chevron-right" size={24} color={COLORS.white} />
          </TouchableOpacity>
        )}

        {/* Menu */}
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.menuGrid}>
          {menuItems.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.menuCard}
              onPress={() => navigation.navigate(item.screen)}
              activeOpacity={0.8}
            >
              <View style={[styles.menuIconBg, { backgroundColor: item.bgColor }]}>
                <MaterialCommunityIcons name={item.icon} size={30} color={item.color} />
              </View>
              <Text style={styles.menuTitle}>{item.title}</Text>
              <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Info Banner */}
        {totalImported === 0 && (
          <View style={styles.infoBanner}>
            <MaterialCommunityIcons name="information-outline" size={22} color={COLORS.primary} />
            <Text style={styles.infoText}>
              Start by importing an Excel file with student certificate data. Then use the scanner to mark certificates as received.
            </Text>
          </View>
        )}

        {/* Footer */}
        <Text style={styles.footer}>Jain University · Certificate Management System</Text>
      </ScrollView>
    </SafeAreaView>
  );
};

const StatCard = ({ label, value, icon, color }) => (
  <View style={styles.statCard}>
    <MaterialCommunityIcons name={icon} size={20} color={color} />
    <Text style={[styles.statValue, { color }]}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.primaryDark },
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { paddingBottom: 32 },

  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 28,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  headerTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  logoContainer: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  headerText: { flex: 1 },
  headerTitle: { fontSize: 22, fontWeight: '700', color: COLORS.white, letterSpacing: 0.3 },
  headerSubtitle: { fontSize: 14, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  fileIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignSelf: 'flex-start',
    gap: 6,
  },
  fileIndicatorText: { color: COLORS.accentLight, fontSize: 12, fontWeight: '500' },

  statsRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: -20,
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 14,
    alignItems: 'center',
    gap: 4,
    ...SHADOW.md,
  },
  statValue: { fontSize: 22, fontWeight: '700' },
  statLabel: { fontSize: 11, color: COLORS.textSecondary, fontWeight: '500' },

  scanCTA: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    marginHorizontal: 16,
    marginTop: 20,
    borderRadius: RADIUS.lg,
    paddingVertical: 16,
    paddingHorizontal: 20,
    gap: 12,
    ...SHADOW.lg,
  },
  scanCTAText: { flex: 1, color: COLORS.white, fontSize: 16, fontWeight: '600' },

  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 24,
    marginBottom: 12,
    marginHorizontal: 16,
  },
  menuGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: 12,
    gap: 10,
  },
  menuCard: {
    width: '47%',
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: 18,
    ...SHADOW.sm,
  },
  menuIconBg: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  menuTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  menuSubtitle: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 16 },

  infoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.accentLight,
    marginHorizontal: 16,
    marginTop: 20,
    borderRadius: RADIUS.md,
    padding: 14,
    gap: 10,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
  },
  infoText: { flex: 1, fontSize: 13, color: COLORS.primaryDark, lineHeight: 20 },

  footer: {
    textAlign: 'center',
    color: COLORS.textLight,
    fontSize: 11,
    marginTop: 24,
  },
});

export default HomeScreen;
