import React from 'react';
import { View, Text, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { Button } from 'react-native-paper';
import Ionicons from '@react-native-vector-icons/ionicons';
import { colors, fonts, spacing } from '../../constants/theme';
import type { ComponentProps } from 'react';

type IoniconsName = ComponentProps<typeof Ionicons>['name'];

interface Props {
  icon: IoniconsName;
  title: string;
  description: string;
  buttonLabel?: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

export default function EmptyState({ icon, title, description, buttonLabel, onPress, style }: Props) {
  return (
    <View style={[styles.container, style]}>
      <View style={styles.iconCircle}>
        <Ionicons name={icon} size={40} color={colors.primary} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.desc}>{description}</Text>
      {buttonLabel && onPress ? <Button mode="contained" onPress={onPress} style={styles.btn} buttonColor={colors.primary}>{buttonLabel}</Button> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl },
  iconCircle: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.tint, justifyContent: 'center', alignItems: 'center', marginBottom: spacing.md },
  title: { fontFamily: fonts.title, fontSize: 20, color: colors.text, marginBottom: spacing.sm, textAlign: 'center' },
  desc: { fontFamily: fonts.body, fontSize: 15, color: colors.textSecondary, textAlign: 'center', marginBottom: spacing.lg },
  btn: { borderRadius: 12 },
});
