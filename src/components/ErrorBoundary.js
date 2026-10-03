import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../utils/theme';

export default class ErrorBoundary extends React.Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    if (__DEV__) console.error('Application rendering failed', error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Text style={{ color: COLORS.text, fontSize: 20, fontWeight: '700', textAlign: 'center' }}>
          Something went wrong.
        </Text>
        <Text style={{ color: COLORS.textSecondary, marginTop: 8, textAlign: 'center' }}>
          Your saved data is unchanged. Try reopening the app.
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => this.setState({ hasError: false })}
          style={{ marginTop: 20, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 10, backgroundColor: COLORS.primary }}
        >
          <Text style={{ color: COLORS.white, fontWeight: '700' }}>Try Again</Text>
        </TouchableOpacity>
      </View>
    );
  }
}
