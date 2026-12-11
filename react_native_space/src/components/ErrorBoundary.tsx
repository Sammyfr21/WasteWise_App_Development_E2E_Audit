import React, { Component, type ReactNode } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Button } from 'react-native-paper';
import { colors, fonts } from '../../constants/theme';

interface State { hasError: boolean; error: Error | null; }

export default class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false, error: null };
  static getDerivedStateFromError(error: Error) { return { hasError: true, error }; }
  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.container}>
          <Text style={styles.title}>App Error</Text>
          <ScrollView style={styles.scroll}><Text style={styles.msg}>{String(this.state.error?.message ?? 'Unknown error')}</Text></ScrollView>
          <Button mode="contained" onPress={() => this.setState({ hasError: false, error: null })} buttonColor={colors.primary}>Retry</Button>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32, backgroundColor: '#FFF' },
  title: { fontFamily: fonts.title, fontSize: 22, color: colors.error, marginBottom: 16 },
  scroll: { maxHeight: 200, marginBottom: 24, width: '100%' },
  msg: { fontFamily: fonts.body, fontSize: 14, color: colors.text },
});
