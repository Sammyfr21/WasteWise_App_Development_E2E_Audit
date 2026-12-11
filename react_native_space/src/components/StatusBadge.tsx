import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { statusColors, fonts, radii } from '../../constants/theme';
import { formatStatus } from '../lib/utils';

export default function StatusBadge({ status }: { status: string }) {
  const c = statusColors[status] ?? statusColors['pending'];
  return (
    <View style={[styles.badge, { backgroundColor: c?.bg ?? '#EEE' }]}>
      <Text style={[styles.text, { color: c?.text ?? '#757575' }]}>{formatStatus(status)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radii.full },
  text: { fontFamily: fonts.caption, fontSize: 12 },
});
