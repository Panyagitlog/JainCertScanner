import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Animated,
  AccessibilityInfo,
  Pressable,
  StatusBar,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../utils/theme';

// ─── Constants ────────────────────────────────────────────────────────────────
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 30_000; // 30 seconds

// ─── Helpers ──────────────────────────────────────────────────────────────────
const validateEmail = (value) => EMAIL_REGEX.test(value.trim());

// ─── Component ────────────────────────────────────────────────────────────────
const LoginScreen = () => {
  const { signIn } = useAuth();

  // Form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);

  // Security state
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState(null);
  const [lockoutRemaining, setLockoutRemaining] = useState(0);

  // Refs
  const passwordRef = useRef(null);
  const errorAnim = useRef(new Animated.Value(0)).current;
  const isMounted = useRef(true);

  // ─── Lifecycle ──────────────────────────────────────────────────────────────
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  // Lockout countdown timer
  useEffect(() => {
    if (!lockoutUntil) return;
    const interval = setInterval(() => {
      const remaining = Math.max(0, lockoutUntil - Date.now());
      setLockoutRemaining(remaining);
      if (remaining <= 0) {
        setLockoutUntil(null);
        setFailedAttempts(0);
        setError('');
        clearInterval(interval);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [lockoutUntil]);

  // Error shake animation
  useEffect(() => {
    if (error) {
      Animated.sequence([
        Animated.timing(errorAnim, { toValue: 1, duration: 60, useNativeDriver: true }),
        Animated.timing(errorAnim, { toValue: -1, duration: 60, useNativeDriver: true }),
        Animated.timing(errorAnim, { toValue: 1, duration: 60, useNativeDriver: true }),
        Animated.timing(errorAnim, { toValue: 0, duration: 60, useNativeDriver: true }),
      ]).start();

      // Announce error for screen readers
      AccessibilityInfo.announceForAccessibility(`Error: ${error}`);
    }
  }, [error, errorAnim]);

  // ─── Validation ─────────────────────────────────────────────────────────────
  const validateForm = useCallback(() => {
    const errors = { email: '', password: '' };
    let valid = true;

    if (!email.trim()) {
      errors.email = 'Email is required.';
      valid = false;
    } else if (!validateEmail(email)) {
      errors.email = 'Enter a valid email address.';
      valid = false;
    }

    if (!password) {
      errors.password = 'Password is required.';
      valid = false;
    } else if (password.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
      valid = false;
    }

    setFieldErrors(errors);
    return valid;
  }, [email, password]);

  // ─── Submit ─────────────────────────────────────────────────────────────────
  const submit = useCallback(async () => {
    if (busy || lockoutUntil) return;

    setError('');
    if (!validateForm()) return;

    setBusy(true);
    try {
      const message = await signIn(email.trim(), password);
      if (!isMounted.current) return;

      if (message) {
        const nextAttempts = failedAttempts + 1;
        setFailedAttempts(nextAttempts);

        if (nextAttempts >= MAX_LOGIN_ATTEMPTS) {
          setLockoutUntil(Date.now() + LOCKOUT_DURATION_MS);
          setError(`Too many failed attempts. Try again in ${LOCKOUT_DURATION_MS / 1000}s.`);
        } else {
          setError(message);
        }
      } else {
        setFailedAttempts(0);
        setLockoutUntil(null);
      }
    } catch (err) {
      if (!isMounted.current) return;
      setError('An unexpected error occurred. Please try again.');
      if (__DEV__) console.error('[LoginScreen] signIn failed:', err);
    } finally {
      if (isMounted.current) setBusy(false);
    }
  }, [busy, lockoutUntil, validateForm, signIn, email, password, failedAttempts]);

  // ─── Handlers ───────────────────────────────────────────────────────────────
  const handleEmailChange = useCallback((text) => {
    setEmail(text);
    if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: '' }));
    if (error) setError('');
  }, [fieldErrors.email, error]);

  const handlePasswordChange = useCallback((text) => {
    setPassword(text);
    if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: '' }));
    if (error) setError('');
  }, [fieldErrors.password, error]);

  const handleEmailSubmit = useCallback(() => {
    passwordRef.current?.focus();
  }, []);

  const toggleShowPassword = useCallback(() => {
    setShowPassword((s) => !s);
    AccessibilityInfo.announceForAccessibility(
      showPassword ? 'Password hidden' : 'Password visible'
    );
  }, [showPassword]);

  const isLockedOut = !!lockoutUntil;
  const isSubmitDisabled = busy || isLockedOut;

  // ─── Render ─────────────────────────────────────────────────────────────────
  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
    >
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Branding */}
        <View style={styles.brandingBlock}>
          <Image
            source={require('../../assets/logo.png')}
            style={styles.logo}
            resizeMode="contain"
            accessibilityLabel="Jain Certificate Scanner logo"
          />
          <Text style={styles.title} accessibilityRole="header">
            Jain Certificate Scanner
          </Text>
          <Text style={styles.subtitle}>Sign in to your account</Text>
        </View>

        {/* Lockout Banner */}
        {isLockedOut && (
          <View style={styles.lockoutBanner} accessibilityRole="alert">
            <Text style={styles.lockoutText}>
              🔒 Account temporarily locked. Try again in{' '}
              {Math.ceil(lockoutRemaining / 1000)}s.
            </Text>
          </View>
        )}

        {/* Error Banner */}
        {!!error && !isLockedOut && (
          <Animated.View
            style={[
              styles.errorBanner,
              { transform: [{ translateX: Animated.multiply(errorAnim, 8) }] },
            ]}
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            <Text style={styles.errorText}>{error}</Text>
          </Animated.View>
        )}

        {/* Email Field */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Email</Text>
          <TextInput
            style={[styles.input, !!fieldErrors.email && styles.inputError]}
            placeholder="you@company.com"
            placeholderTextColor="#9AA0A6"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            keyboardType="email-address"
            returnKeyType="next"
            value={email}
            onChangeText={handleEmailChange}
            onSubmitEditing={handleEmailSubmit}
            editable={!busy && !isLockedOut}
            accessibilityLabel="Email address"
            accessibilityHint="Enter your registered email"
          />
          {!!fieldErrors.email && (
            <Text style={styles.fieldError}>{fieldErrors.email}</Text>
          )}
        </View>

        {/* Password Field */}
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Password</Text>
          <View style={[styles.passwordRow, !!fieldErrors.password && styles.inputError]}>
            <TextInput
              ref={passwordRef}
              style={styles.passwordInput}
              placeholder="Enter your password"
              placeholderTextColor="#9AA0A6"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="password"
              textContentType="password"
              returnKeyType="go"
              value={password}
              onChangeText={handlePasswordChange}
              onSubmitEditing={submit}
              editable={!busy && !isLockedOut}
              onKeyPress={({ nativeEvent }) => {
                // Caps Lock detection (works on some platforms)
                if (nativeEvent.key === 'CapsLock') {
                  setCapsLockOn((c) => !c);
                }
              }}
              accessibilityLabel="Password"
              accessibilityHint="Enter your password"
            />
            <Pressable
              onPress={toggleShowPassword}
              style={styles.showToggle}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            >
              <Text style={styles.showToggleText}>
                {showPassword ? 'Hide' : 'Show'}
              </Text>
            </Pressable>
          </View>
          {capsLockOn && (
            <Text style={styles.capsWarning}>⚠ Caps Lock is on</Text>
          )}
          {!!fieldErrors.password && (
            <Text style={styles.fieldError}>{fieldErrors.password}</Text>
          )}
        </View>

        {/* Forgot Password */}
        <TouchableOpacity
          style={styles.forgotWrap}
          onPress={() => {
            /* navigate to forgot password */
          }}
          accessibilityRole="link"
          accessibilityLabel="Forgot password"
        >
          <Text style={styles.forgotText}>Forgot password?</Text>
        </TouchableOpacity>

        {/* Submit Button */}
        <TouchableOpacity
          style={[styles.button, isSubmitDisabled && styles.buttonDisabled]}
          onPress={submit}
          disabled={isSubmitDisabled}
          accessibilityRole="button"
          accessibilityLabel="Sign in"
          accessibilityState={{ disabled: isSubmitDisabled, busy }}
          activeOpacity={0.85}
        >
          {busy ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.buttonText}>
              {isLockedOut ? 'Locked' : 'Sign In'}
            </Text>
          )}
        </TouchableOpacity>

        {/* Attempts Warning */}
        {failedAttempts > 0 && failedAttempts < MAX_LOGIN_ATTEMPTS && !isLockedOut && (
          <Text style={styles.attemptsWarning}>
            {MAX_LOGIN_ATTEMPTS - failedAttempts} attempt
            {MAX_LOGIN_ATTEMPTS - failedAttempts !== 1 ? 's' : ''} remaining
          </Text>
        )}

        {/* Footer */}
        <Text style={styles.footer}>
          By signing in, you agree to our Terms & Privacy Policy.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#FFFFFF' },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 32,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },

  brandingBlock: { alignItems: 'center', marginBottom: 28 },
  logo: { width: 120, height: 120, marginBottom: 12 },
  title: {
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    color: COLORS.primary,
    letterSpacing: 0.2,
  },
  subtitle: {
    textAlign: 'center',
    marginTop: 6,
    color: '#666',
    fontSize: 14,
  },

  // Banners
  errorBanner: {
    backgroundColor: '#FDECEA',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#C62828',
  },
  errorText: { color: '#C62828', fontSize: 14, fontWeight: '500' },

  lockoutBanner: {
    backgroundColor: '#FFF4E5',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#E65100',
  },
  lockoutText: { color: '#E65100', fontSize: 14, fontWeight: '600' },

  // Fields
  fieldGroup: { marginBottom: 16 },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#333',
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: '#DADCE0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#202124',
    backgroundColor: '#FFFFFF',
  },
  inputError: { borderColor: '#C62828' },
  fieldError: {
    color: '#C62828',
    fontSize: 12,
    marginTop: 4,
    marginLeft: 2,
  },

  // Password row
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#DADCE0',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    paddingRight: 8,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#202124',
  },
  showToggle: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  showToggleText: {
    color: COLORS.primary,
    fontWeight: '600',
    fontSize: 13,
  },
  capsWarning: {
    color: '#E65100',
    fontSize: 12,
    marginTop: 4,
    marginLeft: 2,
  },

  // Forgot
  forgotWrap: {
    alignSelf: 'flex-end',
    marginTop: -4,
    marginBottom: 20,
    paddingVertical: 4,
  },
  forgotText: { color: COLORS.primary, fontSize: 14, fontWeight: '600' },

  // Button
  button: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  buttonDisabled: { opacity: 0.55 },
  buttonText: {
    color: COLORS.white,
    fontWeight: '700',
    fontSize: 16,
    letterSpacing: 0.3,
  },

  // Misc
  attemptsWarning: {
    textAlign: 'center',
    color: '#E65100',
    fontSize: 12,
    marginTop: 10,
    fontWeight: '500',
  },
  footer: {
    textAlign: 'center',
    color: '#9AA0A6',
    fontSize: 11,
    marginTop: 24,
    lineHeight: 16,
  },
});

export default LoginScreen;