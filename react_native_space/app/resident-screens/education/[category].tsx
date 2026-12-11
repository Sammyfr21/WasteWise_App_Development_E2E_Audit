import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import Ionicons from '@react-native-vector-icons/ionicons';
import MaterialDesignIcons from '@react-native-vector-icons/material-design-icons';
import { colors, fonts, spacing, radii, shadows } from '../../../constants/theme';
import { EDUCATION_GUIDES } from '../../../constants/education';

export default function EducationDetail() {
  const { category = '' } = useLocalSearchParams();
  const guide = EDUCATION_GUIDES.find(g => g.key === category);
  if (!guide) return <><Stack.Screen options={{ title: 'Guide' }} /><Text style={{ padding: 24 }}>Guide not found</Text></>;
  return (
    <>
      <Stack.Screen options={{ title: guide.title }} />
      <ScrollView style={styles.root} contentContainerStyle={{ paddingBottom: 48 }}>
        <View style={[styles.headerBand, { backgroundColor: guide.color + '20' }]}>
          <MaterialDesignIcons name={guide.icon as any} size={48} color={guide.color} />
          <Text style={[styles.headerTitle, { color: guide.color }]}>{guide.title}</Text>
        </View>
        <View style={styles.content}>
          <View style={styles.card}>
            <Text style={styles.sLabel}>What goes in</Text>
            {guide.whatGoesIn.map((item, i) => <View key={i} style={styles.listRow}><Ionicons name="checkmark-circle" size={18} color={colors.primary} /><Text style={styles.listText}>{item}</Text></View>)}
          </View>
          <View style={styles.card}>
            <Text style={styles.sLabel}>Keep out</Text>
            {guide.keepOut.map((item, i) => <View key={i} style={styles.listRow}><Ionicons name="close-circle" size={18} color={colors.error} /><Text style={styles.listText}>{item}</Text></View>)}
          </View>
          <View style={styles.card}>
            <Text style={styles.sLabel}>How to prepare</Text>
            {guide.howToPrepare.map((item, i) => <View key={i} style={styles.listRow}><Text style={styles.stepNum}>{i + 1}</Text><Text style={styles.listText}>{item}</Text></View>)}
          </View>
          <View style={[styles.card, { backgroundColor: colors.limeTint }]}>
            <Ionicons name="bulb" size={20} color={colors.secondary} />
            <Text style={styles.factTitle}>Did you know?</Text>
            <Text style={styles.factText}>{guide.didYouKnow}</Text>
          </View>
        </View>
      </ScrollView>
    </>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  headerBand: { padding: spacing.xl, alignItems: 'center', borderBottomLeftRadius: radii.xl, borderBottomRightRadius: radii.xl },
  headerTitle: { fontFamily: fonts.title, fontSize: 24, marginTop: 8 },
  content: { padding: spacing.md },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, marginBottom: spacing.md, ...shadows.card },
  sLabel: { fontFamily: fonts.subtitle, fontSize: 16, color: colors.text, marginBottom: spacing.sm },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  listText: { fontFamily: fonts.body, fontSize: 14, color: colors.text, flex: 1 },
  stepNum: { fontFamily: fonts.bodySemiBold, fontSize: 14, color: colors.primary, width: 20, textAlign: 'center' },
  factTitle: { fontFamily: fonts.subtitle, fontSize: 15, color: colors.text, marginTop: 8, marginBottom: 4 },
  factText: { fontFamily: fonts.body, fontSize: 14, color: colors.text },
});
