import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Vibration,
  Alert,
  Animated,
  StatusBar,
  Dimensions,
  ActivityIndicator,
  Modal,
  ScrollView,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { COLORS, RADIUS } from '../utils/theme';

const { width: SCREEN_W } = Dimensions.get('window');
const SCAN_BOX_SIZE = SCREEN_W * 0.7;

const ScannerScreen = ({ navigation }) => {
  const [permission, requestPermission] = useCameraPermissions();
  const [flashOn, setFlashOn]           = useState(false);
  const [lastResult, setLastResult]     = useState(null);
  const [detailStudent, setDetailStudent] = useState(null); // shown in bottom-sheet modal
  const [detailType, setDetailType] = useState(null); // 'success' or 'duplicate'
  const [testedCodes, setTestedCodes] = useState([]); // recent scanned codes with status
  const [testedModalVisible, setTestedModalVisible] = useState(false);

  // ✅ OPTIMIZATION: Destructure scannedCount and lastScanned from global application context
  const { students, scannedCount, markReceived, incrementScanned, incrementDuplicate, lastScanned, setLastScanned } = useApp();

  const cooldown     = useRef(false);
  const fadeAnim     = useRef(new Animated.Value(0)).current;
  const scanLineAnim = useRef(new Animated.Value(0)).current;

  // ── Animated scan line ────────────────────────────────────────────────────
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineAnim, { toValue: 1, duration: 1800, useNativeDriver: true }),
        Animated.timing(scanLineAnim, { toValue: 0, duration: 1800, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [scanLineAnim]);

  const scanLineY = scanLineAnim.interpolate({
    inputRange:  [0, 1],
    outputRange: [0, SCAN_BOX_SIZE - 4],
  });

  // ── Show toast + open detail modal on success or duplicate ─────────────────────────────
  const showResult = useCallback(
    (type, student) => {
      // ✅ FIX: Stop any running animations and reset tracking scale to prevent toast layout tearing
      fadeAnim.stopAnimation();
      fadeAnim.setValue(0);

      setLastResult({ type, student });

      if (type === 'success' || type === 'duplicate') {
        // Open full detail popup for successful scans and duplicate scans
        setDetailStudent(student);
        setDetailType(type);
      }

      Animated.sequence([
        Animated.timing(fadeAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
        Animated.delay(2800),
        Animated.timing(fadeAnim, { toValue: 0, duration: 300, useNativeDriver: true }),
      ]).start(({ finished }) => {
        // ✅ FIX: Only unmount view context if the animation finished naturally without interruption
        if (finished) {
          setLastResult(null);
        }
      });
    },
    [fadeAnim]
  );

  // ── Barcode scan handler ──────────────────────────────────────────────────
  const handleBarcodeScanned = useCallback(
    ({ data }) => {
      // ✅ FIX: Block background camera evaluation threads while detail view modal is active
      if (cooldown.current || !data || !!detailStudent) return;
      cooldown.current = true;

      if (students.length === 0) {
        Alert.alert(
          'No Data',
          'Please import student Excel data first before scanning.',
          [
            { text: 'Go to Import', onPress: () => navigation.navigate('ImportExcel') },
            { text: 'OK' },
          ]
        );
        setTimeout(() => { cooldown.current = false; }, 2000);
        return;
      }

      // Normalize scanned code: remove hidden chars, whitespace, line breaks, uppercase
      const normalize = (v = '') =>
        String(v || '')
          .replace(/[\u200B-\u200D\uFEFF]/g, '')
          .replace(/\r|\n|\t/g, '')
          .replace(/\s+/g, '')
          .trim()
          .toUpperCase();

      const scannedRaw = data;
      const scannedCode = normalize(scannedRaw);

      console.log('SCANNED:', scannedRaw);
      console.log('NORMALIZED SCAN:', scannedCode);

      // Prevent immediate duplicate scans of same value
      if (lastScanned && String(lastScanned).toUpperCase() === scannedCode) {
        // treat as duplicate - but still look up full student data to display
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        Vibration.vibrate([80]);
        incrementDuplicate();
        
        // Look up the student data for this code to show full details
        const { found, studentData } = markReceived(scannedCode);
        showResult('duplicate', found ? studentData : { userId: scannedCode });
        
        // log tested code as duplicate
        setTestedCodes((prev) => [{ code: scannedCode, status: 'duplicate', time: new Date().toLocaleTimeString() }, ...prev].slice(0, 200));
        setTimeout(() => { cooldown.current = false; }, 1500);
        return;
      }

      const { found, alreadyReceived, studentData } = markReceived(scannedCode);

      // Log the tested code with status for user inspection
      if (!found) {
        setTestedCodes((prev) => [{ code: scannedCode, status: 'notfound', time: new Date().toLocaleTimeString() }, ...prev].slice(0, 200));
      } else if (alreadyReceived) {
        setTestedCodes((prev) => [{ code: scannedCode, status: 'duplicate', time: new Date().toLocaleTimeString() }, ...prev].slice(0, 200));
      } else {
        setTestedCodes((prev) => [{ code: scannedCode, status: 'success', time: new Date().toLocaleTimeString() }, ...prev].slice(0, 200));
      }

      if (!found) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        showResult('notfound', { enrolmentNo: scannedCode });
      } else if (alreadyReceived) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        Vibration.vibrate([100, 50, 100]);
        incrementDuplicate();
        showResult('duplicate', studentData);
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        Vibration.vibrate(200);
        incrementScanned();
        // setLastScanned to block immediate duplicates
        if (studentData?.userId) setLastScanned(studentData.userId);
        showResult('success', studentData);
      }

      setTimeout(() => { cooldown.current = false; }, 2500);
    },
    // ✅ FIX: Added detailStudent into dependencies to safely track screen layer toggles
    [students, markReceived, incrementScanned, incrementDuplicate, showResult, navigation, detailStudent, lastScanned, setLastScanned]
  );

  // ── Permission states ─────────────────────────────────────────────────────
  if (!permission) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.permissionScreen}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.primaryDark} />
        <View style={styles.permissionContent}>
          <MaterialCommunityIcons name="camera-off" size={72} color={COLORS.primary} />
          <Text style={styles.permissionTitle}>Camera Access Required</Text>
          <Text style={styles.permissionText}>
            This app needs camera access to scan barcodes on student certificates.
          </Text>
          <TouchableOpacity style={styles.permissionBtn} onPress={requestPermission}>
            <Text style={styles.permissionBtnText}>Grant Camera Permission</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ── Toast config ──────────────────────────────────────────────────────────
  const resultColors   = { success: COLORS.success, duplicate: COLORS.error, notfound: COLORS.warning };
  const resultIcons    = { success: 'check-circle', duplicate: 'alert-circle', notfound: 'help-circle' };
  const resultMessages = {
    success:   'Certificate Received Successfully!',
    duplicate: 'Already Received — Duplicate Scan',
    notfound:  'No Record Found for this Barcode',
  };

  // ── All detail rows shown in modal ────────────────────────────────────────
  const detailRows = detailStudent
    ? [
        ['Student Name',       detailStudent.studentName],
        ['Company Name',       detailStudent.industryOJT],
        ['User ID',            detailStudent.userId],
        ['Enrolment No',       detailStudent.enrolmentNo],
        ['Course',             detailStudent.courseName],
        ['Course Code',        detailStudent.courseCode],
        ['Mobile Number',      detailStudent.mobileNumber],
        ['Email',              detailStudent.email],
        ['SIDH ID',            detailStudent.sidhId],
        ['Date of Birth',      detailStudent.dob],
        ['Father\'s Name',     detailStudent.fathersName],
        ['Mother\'s Name',     detailStudent.mothersName],
        ['Aadhar No',          detailStudent.aadharNo],
        ['OJT Status',         detailStudent.ojtStatus],
        ['Result',             detailStudent.result],
        ['Grade',              detailStudent.grade],
        ['Received Date',      detailStudent.receivedDate],
        ['Received Time',      detailStudent.receivedTime],
      ]
    : [];

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={flashOn}
        barcodeScannerSettings={{
          barcodeTypes: ['code128'],
        }}
        onBarcodeScanned={handleBarcodeScanned}
      />

      {/* ── Overlay ── */}
      <View style={styles.overlay}>

        {/* Top bar */}
        <View style={styles.overlayTop}>
          <View style={styles.topBar}>
            <TouchableOpacity style={styles.topBarBtn} onPress={() => navigation.goBack()}>
              <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.white} />
            </TouchableOpacity>
            <Text style={styles.topBarTitle}>Scan Certificate</Text>
            <TouchableOpacity style={styles.topBarBtn} onPress={() => setFlashOn((f) => !f)}>
              <MaterialCommunityIcons
                name={flashOn ? 'flash' : 'flash-off'}
                size={24}
                color={flashOn ? '#FFD600' : COLORS.white}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Middle: sides + scan box */}
        <View style={styles.overlayMiddle}>
          <View style={styles.overlaySide} />
          <View style={styles.scanBox}>
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />
            <Animated.View style={[styles.scanLine, { transform: [{ translateY: scanLineY }] }]} />
          </View>
          <View style={styles.overlaySide} />
        </View>

        {/* Bottom info */}
        <View style={styles.overlayBottom}>
          <Text style={styles.scanHintText}>Align the barcode within the frame</Text>
          <Text style={styles.scanHintSub}>Supports Code128</Text>

          <View style={styles.bottomStats}>
            <View style={styles.bottomStat}>
              <MaterialCommunityIcons name="database" size={16} color="rgba(255,255,255,0.7)" />
              <Text style={styles.bottomStatText}>{students.length} Records Loaded</Text>
            </View>
            <View style={styles.bottomStat}>
              <MaterialCommunityIcons name="check-all" size={16} color="rgba(255,255,255,0.7)" />
              {/* ✅ FIX: Display the pre-calculated state variable for immediate UI reactive performance */}
              <Text style={styles.bottomStatText}>
                {scannedCount} Scanned
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.dashboardBtn}
            onPress={() => navigation.navigate('Dashboard')}
          >
            <MaterialCommunityIcons name="chart-bar" size={18} color={COLORS.white} />
            <Text style={styles.dashboardBtnText}>View Dashboard</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.dashboardBtn, { marginTop: 12, backgroundColor: 'rgba(255,255,255,0.08)' }]}
            onPress={() => setTestedModalVisible(true)}
          >
            <MaterialCommunityIcons name="history" size={18} color={COLORS.white} />
            <Text style={styles.dashboardBtnText}>View Tested Codes</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Result Toast ── */}
      {lastResult && (
        <Animated.View
          style={[
            styles.resultToast,
            { opacity: fadeAnim, borderLeftColor: resultColors[lastResult.type] },
          ]}
        >
          <MaterialCommunityIcons
            name={resultIcons[lastResult.type]}
            size={28}
            color={resultColors[lastResult.type]}
          />
          <View style={styles.resultToastContent}>
            <Text style={[styles.resultToastTitle, { color: resultColors[lastResult.type] }]}>
              {resultMessages[lastResult.type]}
            </Text>
            {lastResult.student?.studentName ? (
              <>
                <Text style={styles.resultToastName}>{lastResult.student.studentName}</Text>
                <Text style={styles.resultToastDetail}>
                  {lastResult.student.userId || lastResult.student.enrolmentNo} · {lastResult.student.courseName}
                </Text>
              </>
            ) : (
              <Text style={styles.resultToastDetail}>
                Value: {lastResult.student?.enrolmentNo}
              </Text>
            )}
          </View>
        </Animated.View>
      )}

      {/* ── Student Detail Bottom Sheet Modal ── */}
      <Modal
        visible={!!detailStudent}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setDetailStudent(null);
          setDetailType(null);
        }}
      >
        <View style={modalStyles.backdrop}>
          <View style={modalStyles.sheet}>

            {/* Header */}
            <View style={modalStyles.header}>
              <View style={modalStyles.headerIconWrap}>
                <MaterialCommunityIcons 
                  name={detailType === 'duplicate' ? 'alert-circle' : 'check-circle'} 
                  size={26} 
                  color={detailType === 'duplicate' ? COLORS.error : COLORS.success} 
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={modalStyles.headerTitle}>
                  {detailType === 'duplicate' ? 'Duplicate Scan' : 'Certificate Received'}
                </Text>
                <Text style={modalStyles.headerSub}>
                  {detailType === 'duplicate' ? 'Already scanned previously' : 'Scan recorded · Remark updated'}
                </Text>
              </View>
              <TouchableOpacity 
                style={modalStyles.closeBtn} 
                onPress={() => {
                  setDetailStudent(null);
                  setDetailType(null);
                }}
              >
                <MaterialCommunityIcons name="close" size={20} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Industry for OJT - Main Title */}
            {detailStudent && detailStudent.industryOJT && (
              <View style={modalStyles.industryBanner}>
                <Text style={modalStyles.industryTitle}>{detailStudent.industryOJT}</Text>
              </View>
            )}

            {/* Name card */}
            {detailStudent && (
              <View style={modalStyles.nameCard}>
                <View style={modalStyles.avatarCircle}>
                  <Text style={modalStyles.avatarText}>
                    {(detailStudent.studentName || '?')[0].toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={modalStyles.nameCardName} numberOfLines={1}>
                    {detailStudent.studentName}
                  </Text>
                  <Text style={modalStyles.nameCardSub}>
                    {detailStudent.userId
                      ? `User ID: ${detailStudent.userId}`
                      : `Enrolment: ${detailStudent.enrolmentNo}`}
                  </Text>
                </View>
                <View style={modalStyles.receivedBadge}>
                  <MaterialCommunityIcons name="check" size={12} color="#fff" />
                  <Text style={modalStyles.receivedBadgeText}>Received</Text>
                </View>
              </View>
            )}

            {/* Received date/time highlight */}
            {detailStudent?.receivedDate ? (
              <View style={modalStyles.dateRow}>
                <MaterialCommunityIcons name="calendar-check" size={16} color={COLORS.success} />
                <Text style={modalStyles.dateText}>
                  Received on {detailStudent.receivedDate} at {detailStudent.receivedTime}
                </Text>
              </View>
            ) : null}

            {/* All detail rows */}
            <ScrollView
              style={modalStyles.scrollArea}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 8 }}
            >
              {detailRows.map(([label, value]) =>
                value ? (
                  <View key={label} style={modalStyles.row}>
                    <Text style={modalStyles.rowLabel}>{label}</Text>
                    <Text
                      style={[
                        modalStyles.rowValue,
                        label === 'Remark' && value === 'Received' && modalStyles.rowValueReceived,
                      ]}
                    >
                      {String(value)}
                    </Text>
                  </View>
                ) : null
              )}
            </ScrollView>

            {/* Done button */}
            <TouchableOpacity
              style={modalStyles.doneBtn}
              onPress={() => {
                setDetailStudent(null);
                setDetailType(null);
              }}
            >
              <MaterialCommunityIcons name="check" size={18} color={COLORS.white} />
              <Text style={modalStyles.doneBtnText}>
                {detailType === 'duplicate' ? 'Got it — Continue Scanning' : 'Done — Continue Scanning'}
              </Text>
            </TouchableOpacity>

          </View>
        </View>
      </Modal>

      {/* ── Tested Codes Modal ── */}
      <Modal
        visible={testedModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setTestedModalVisible(false)}
      >
        <View style={modalStyles.backdrop}>
          <View style={modalStyles.sheet}>
            <View style={[modalStyles.header, { borderBottomColor: '#EFEFEF' }]}>
              <View style={modalStyles.headerIconWrap}>
                <MaterialCommunityIcons name="history" size={26} color={COLORS.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={modalStyles.headerTitle}>Tested Codes</Text>
                <Text style={modalStyles.headerSub}>Recent scanned values and statuses</Text>
              </View>
              <TouchableOpacity style={modalStyles.closeBtn} onPress={() => setTestedModalVisible(false)}>
                <MaterialCommunityIcons name="close" size={20} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={{ paddingBottom: 12 }}>
              {testedCodes.length === 0 ? (
                <View style={{ padding: 20 }}>
                  <Text style={{ color: COLORS.textSecondary }}>No tests yet. Scan a barcode to begin.</Text>
                </View>
              ) : (
                testedCodes.map((t, i) => (
                  <View key={`${t.code}-${i}`} style={modalStyles.testedRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={modalStyles.testedCode}>{t.code}</Text>
                      <Text style={modalStyles.testedTime}>{t.time}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <View style={[modalStyles.statusBadge, t.status === 'success' ? { backgroundColor: '#E8F5E9' } : t.status === 'notfound' ? { backgroundColor: '#FFF4E5' } : { backgroundColor: '#FDECEA' }]}>
                        <Text style={[modalStyles.statusText, t.status === 'success' ? { color: COLORS.success } : t.status === 'notfound' ? { color: '#FF8C00' } : { color: COLORS.error }]}>{t.status.toUpperCase()}</Text>
                      </View>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>

            <TouchableOpacity style={modalStyles.doneBtn} onPress={() => setTestedModalVisible(false)}>
              <MaterialCommunityIcons name="close" size={18} color={COLORS.white} />
              <Text style={modalStyles.doneBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

    </View>
  );
};

// ── STYLES ──────────────────────────────────────────────────────────────────
const OVERLAY_COLOR    = 'rgba(0,0,0,0.65)';
const CORNER_SIZE      = 28;
const CORNER_THICKNESS = 4;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  centered:  { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.background },

  permissionScreen:  { flex: 1, backgroundColor: COLORS.background },
  permissionContent: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  permissionTitle:   { fontSize: 22, fontWeight: '700', color: COLORS.text, marginTop: 20, marginBottom: 12 },
  permissionText:    { fontSize: 15, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: 28 },
  permissionBtn:     { backgroundColor: COLORS.primary, borderRadius: RADIUS.full, paddingVertical: 14, paddingHorizontal: 32 },
  permissionBtnText: { color: COLORS.white, fontSize: 16, fontWeight: '600' },

  overlay:    { flex: 1 },
  overlayTop: { backgroundColor: OVERLAY_COLOR },

  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingTop: (StatusBar.currentHeight || 24) + 8,
    paddingHorizontal: 16, paddingBottom: 16,
  },
  topBarBtn: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },
  topBarTitle: { color: COLORS.white, fontSize: 18, fontWeight: '700' },

  overlayMiddle: { flexDirection: 'row', height: SCAN_BOX_SIZE },
  overlaySide:   { flex: 1, backgroundColor: OVERLAY_COLOR },
  scanBox:       { width: SCAN_BOX_SIZE, height: SCAN_BOX_SIZE, position: 'relative', overflow: 'hidden' },

  corner:   { position: 'absolute', width: CORNER_SIZE, height: CORNER_SIZE },
  cornerTL: { top: 0,    left: 0,  borderTopWidth: CORNER_THICKNESS,    borderLeftWidth: CORNER_THICKNESS,  borderColor: '#64B5F6', borderTopLeftRadius: 6 },
  cornerTR: { top: 0,    right: 0, borderTopWidth: CORNER_THICKNESS,    borderRightWidth: CORNER_THICKNESS, borderColor: '#64B5F6', borderTopRightRadius: 6 },
  cornerBL: { bottom: 0, left: 0,  borderBottomWidth: CORNER_THICKNESS, borderLeftWidth: CORNER_THICKNESS,  borderColor: '#64B5F6', borderBottomLeftRadius: 6 },
  cornerBR: { bottom: 0, right: 0, borderBottomWidth: CORNER_THICKNESS, borderRightWidth: CORNER_THICKNESS, borderColor: '#64B5F6', borderBottomRightRadius: 6 },

  scanLine: {
    position: 'absolute', left: 0, right: 0, height: 3,
    backgroundColor: '#64B5F6',
    shadowColor: '#64B5F6', shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1, shadowRadius: 6, elevation: 4,
  },

  overlayBottom: {
    flex: 1, backgroundColor: OVERLAY_COLOR,
    alignItems: 'center', paddingTop: 20, paddingBottom: 32, paddingHorizontal: 24,
  },
  scanHintText: { color: COLORS.white, fontSize: 15, fontWeight: '600', marginBottom: 4 },
  scanHintSub:  { color: 'rgba(255,255,255,0.6)', fontSize: 12, marginBottom: 20 },

  bottomStats: {
    flexDirection: 'row', gap: 20, marginBottom: 20,
    backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: RADIUS.md,
    paddingVertical: 10, paddingHorizontal: 20,
  },
  bottomStat:     { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bottomStatText: { color: 'rgba(255,255,255,0.85)', fontSize: 13 },

  dashboardBtn: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: RADIUS.full,
    paddingVertical: 10, paddingHorizontal: 24, gap: 8,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)',
  },
  dashboardBtnText: { color: COLORS.white, fontSize: 14, fontWeight: '600' },

  resultToast: {
    position: 'absolute', bottom: 100, left: 16, right: 16,
    backgroundColor: COLORS.white, borderRadius: RADIUS.lg,
    padding: 16, flexDirection: 'row', alignItems: 'flex-start', gap: 12,
    borderLeftWidth: 5,
    shadowColor: '#000', shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3, shadowRadius: 16, elevation: 12,
  },
  resultToastContent: { flex: 1 },
  resultToastTitle:   { fontSize: 14, fontWeight: '700', marginBottom: 4 },
  resultToastName:    { fontSize: 16, fontWeight: '600', color: COLORS.text, marginBottom: 2 },
  resultToastDetail:  { fontSize: 12, color: COLORS.textSecondary },
});

const modalStyles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 34,
    maxHeight: '90%',
  },

  header: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    marginBottom: 14, paddingBottom: 14,
    borderBottomWidth: 1, borderBottomColor: '#EFEFEF',
  },
  headerIconWrap: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: '#E8F5E9',
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: 17, fontWeight: '700', color: COLORS.text },
  headerSub:   { fontSize: 12, color: COLORS.textSecondary, marginTop: 1 },
  closeBtn: {
    width: 32, height: 32, borderRadius: 16,
    backgroundColor: '#F5F5F5',
    alignItems: 'center', justifyContent: 'center',
  },

  nameCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#F0F4FF', borderRadius: 14,
    padding: 14, marginBottom: 10,
  },
  avatarCircle: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: COLORS.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText:    { color: '#fff', fontSize: 18, fontWeight: '700' },
  nameCardName:  { fontSize: 15, fontWeight: '700', color: COLORS.text },
  nameCardSub:   { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  receivedBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: COLORS.success,
    borderRadius: 20, paddingVertical: 4, paddingHorizontal: 8,
  },
  receivedBadgeText: { color: '#fff', fontSize: 11, fontWeight: '700' },

  dateRow: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#F0FFF4', borderRadius: 10,
    paddingVertical: 8, paddingHorizontal: 12, marginBottom: 10,
  },
  dateText: { fontSize: 13, color: COLORS.success, fontWeight: '600' },

  industryBanner: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginBottom: 14,
    alignItems: 'center',
  },
  industryTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: COLORS.white,
    textAlign: 'center',
    lineHeight: 28,
  },

  scrollArea: { maxHeight: 340 },
  row: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start',
    paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: '#F3F3F3', gap: 12,
  },
  rowLabel:         { fontSize: 13, color: COLORS.textSecondary, width: 130, flexShrink: 0 },
  rowValue:         { fontSize: 13, fontWeight: '600', color: COLORS.text, flex: 1, textAlign: 'right' },
  rowValueReceived: { color: COLORS.success },

  testedRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: 12, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: '#F3F3F3',
  },
  testedCode: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  testedTime: { fontSize: 12, color: COLORS.textSecondary, marginTop: 4 },
  statusBadge: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 12 },
  statusText: { fontSize: 12, fontWeight: '700' },

  doneBtn: {
    marginTop: 16,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.full, paddingVertical: 14,
  },
  doneBtnText: { color: COLORS.white, fontSize: 15, fontWeight: '700' },
});

export default ScannerScreen;