import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { Stack, router } from 'expo-router';
import MaterialDesignIcons from '@react-native-vector-icons/material-design-icons';
import Ionicons from '@react-native-vector-icons/ionicons';
import { colors, fonts, spacing, radii, shadows } from '../../../constants/theme';
import { EDUCATION_GUIDES } from '../../../constants/education';

export default function EducationIndex() {
  return (
    <>
      <Stack.Screen options={{ title: 'Recycling Guide' }} />
      <ScrollView style={styles.root} contentContainerStyle={{ padding: spacing.md, paddingBottom: 48 }}>
        <View style={styles.heroBanner}>
          <Ionicons name="leaf" size={32} color={colors.primary} />
          <Text style={styles.heroText}>Sort it right</Text>
          <Text style={styles.heroSub}>Learn how to prepare each type of waste for recycling.</Text>
        </View>
        <View style={styles.grid}>
          {EDUCATION_GUIDES.map(g => (
            <Pressable key={g.key} style={styles.tile} onPress={() => router.push(`/resident-screens/education/${g.key}`)}>
              <View style={[styles.tileColor, { backgroundColor: g.color + '20' }]}>
                <MaterialDesignIcons name={g.icon as any} size={36} color={g.color} />
              </View>
              <Text style={styles.tileLabel}>{g.title}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  heroBanner: { backgroundColor: colors.tint, borderRadius: radii.lg, padding: spacing.lg, alignItems: 'center', marginBottom: spacing.md },
  heroText: { fontFamily: fonts.title, fontSize: 22, color: colors.text, marginTop: 8 },
  heroSub: { fontFamily: fonts.body, fontSize: 14, color: colors.textSecondary, textAlign: 'center', marginTop: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: { width: '48%' as any, flexGrow: 1, backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, alignItems: 'center', ...shadows.card },
  tileColor: { width: 72, height: 72, borderRadius: 36, justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  tileLabel: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.text, textAlign: 'center' },
});
