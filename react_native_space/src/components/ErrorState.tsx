import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Button } from 'react-native-paper';
import { colors, fonts, spacing, radii } from '../../constants/theme';

export default function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Something went wrong</Text>
        <Text style={styles.msg}>{message ?? 'An unexpected error occurred.'}</Text>
        {onRetry ? <Button mode="contained" onPress={onRetry} buttonColor={colors.error} style={styles.btn}>Retry</Button> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl },
  card: { backgroundColor: '#FFEBEE', borderRadius: radii.lg, padding: spacing.lg, alignItems: 'center', width: '100%' },
  title: { fontFamily: fonts.title, fontSize: 18, color: colors.error, marginBottom: spacing.sm },
  msg: { fontFamily: fonts.body, fontSize: 14, color: colors.text, textAlign: 'center', marginBottom: spacing.md },
  btn: { borderRadius: radii.md },
});
