import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, Modal } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@react-native-vector-icons/ionicons';
import { useSignedUrl } from '../hooks/useSignedUrl';
import { colors, fonts, spacing, radii, shadows } from '../../constants/theme';

interface Props {
  bucket: 'request-photos' | 'report-photos' | 'collection-photos';
  path: string | null | undefined;
  label: string;
}

/** Card with a private Storage photo. Tapping it opens the full picture. */
export default function SignedPhoto({ bucket, path, label }: Props) {
  const url = useSignedUrl(bucket, path);
  const [open, setOpen] = useState(false);
  if (!path) return null;

  return (
    <View style={styles.card}>
      <Text style={styles.label}>{label}</Text>
      {url ? (
        <Pressable onPress={() => setOpen(true)} accessibilityRole="imagebutton" accessibilityLabel={`${label}, open full size`}>
          <Image source={{ uri: url }} style={styles.photo} contentFit="cover" transition={200} />
        </Pressable>
      ) : (
        <View style={[styles.photo, styles.placeholder]}><Ionicons name="image" size={32} color={colors.textSecondary} /></View>
      )}
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.viewer} onPress={() => setOpen(false)} accessibilityLabel="Close photo">
          {url ? <Image source={{ uri: url }} style={styles.full} contentFit="contain" /> : null}
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, marginBottom: spacing.md, ...shadows.card },
  label: { fontFamily: fonts.subtitle, fontSize: 16, color: colors.text, marginBottom: spacing.sm },
  photo: { width: '100%', height: 200, borderRadius: radii.md, backgroundColor: colors.skeleton },
  placeholder: { justifyContent: 'center', alignItems: 'center' },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', padding: spacing.md },
  full: { width: '100%', height: '85%' },
});
