import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, RefreshControl, Alert, Platform } from 'react-native';
import { TextInput, Button, Snackbar, SegmentedButtons } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@react-native-vector-icons/ionicons';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { useFocusRefresh } from '../../src/hooks/useFocusRefresh';
import { supabase } from '../../src/lib/supabase';
import { uploadImageFromUri } from '../../src/lib/storage';
import StatusBadge from '../../src/components/StatusBadge';
import EmptyState from '../../src/components/EmptyState';
import { colors, fonts, spacing, radii, shadows } from '../../constants/theme';
import { REPORT_CATEGORIES, formatDate, getReportCategoryInfo } from '../../src/lib/utils';
import type { EnvironmentalReport, ReportCategory } from '../../src/types';
import type { ComponentProps } from 'react';

export default function ReportTab() {
  const { session, profile } = useAuth();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState('new');
  const [category, setCategory] = useState<ReportCategory | ''>('');
  const [description, setDescription] = useState('');
  const [address, setAddress] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [snack, setSnack] = useState('');
  const [successRef, setSuccessRef] = useState('');
  const [reports, setReports] = useState<EnvironmentalReport[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const uid = session?.user?.id;

  const fetchReports = useCallback(async () => {
    if (!uid) return;
    const { data } = await supabase.from('environmental_reports').select('*').eq('user_id', uid).order('created_at', { ascending: false });
    setReports((data as EnvironmentalReport[] | null) ?? []);
  }, [uid]);

  useFocusRefresh(fetchReports);

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!result.canceled) setPhoto(result.assets?.[0]?.uri ?? null);
  };

  const useLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') { setSnack('Location permission denied'); return; }
      const loc = await Location.getCurrentPositionAsync({});
      setCoords({ lat: loc.coords.latitude, lng: loc.coords.longitude });
      const geo = await Location.reverseGeocodeAsync({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
      if (geo?.[0]) setAddress([geo[0].street, geo[0].city, geo[0].region].filter(Boolean).join(', '));
    } catch {
      setSnack('Could not look up your address. Please type it in.');
    }
  };

  const submit = async () => {
    if (!category || !description || !address) { setSnack('Please fill required fields.'); return; }
    if (category === 'illegal_dumping' && !photo) { setSnack('Photo required for illegal dumping.'); return; }
    if (!uid || !profile?.community) { setSnack('Your profile is still loading. Please try again.'); return; }
    setLoading(true);
    try {
      let photoPath: string | null = null;
      if (photo) {
        const path = `${uid}/${Date.now()}.jpg`;
        photoPath = await uploadImageFromUri('report-photos', path, photo);
      }
      const { data, error } = await supabase.from('environmental_reports').insert({
        user_id: uid,
        category,
        description,
        photo_path: photoPath,
        latitude: coords?.lat ?? null,
        longitude: coords?.lng ?? null,
        address,
        community: profile.community,
        observed_at: new Date().toISOString(),
      }).select('report_reference').single();
      if (error) throw error;
      setSuccessRef(data?.report_reference ?? 'RPT-submitted');
    } catch (error) {
      setSnack(error instanceof Error ? error.message : 'Could not submit your report. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (successRef) {
    return (
      <View style={styles.successContainer}>
        <View style={styles.successCircle}><Ionicons name="checkmark" size={48} color={colors.primary} /></View>
        <Text style={styles.successTitle}>Report Submitted</Text>
        <Text style={styles.successRef}>{successRef}</Text>
        <Button mode="contained" onPress={() => { setSuccessRef(''); setTab('reports'); fetchReports(); }} buttonColor={colors.primary}>View Reports</Button>
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <Text style={styles.headerTitle}>Report</Text>
      <SegmentedButtons value={tab} onValueChange={setTab} buttons={[{ value: 'new', label: 'New Report' }, { value: 'reports', label: 'My Reports' }]} style={styles.seg} />
      {tab === 'new' ? (
        <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>Category</Text>
          <View style={styles.catGrid}>
            {REPORT_CATEGORIES.map(c => (
              <Pressable key={c.key} style={[styles.catChip, category === c.key && styles.catChipActive]} onPress={() => setCategory(c.key)}>
                <Ionicons name={c.icon} size={20} color={category === c.key ? '#FFF' : colors.primary} />
                <Text style={[styles.catChipText, category === c.key && { color: '#FFF' }]}>{c.label}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput label="Description" value={description} onChangeText={setDescription} mode="outlined" multiline numberOfLines={3} outlineColor={colors.border} activeOutlineColor={colors.secondary} style={styles.input} outlineStyle={{ borderRadius: radii.md }} />
          <Pressable style={styles.photoUpload} onPress={pickPhoto}>
            {photo ? <Image source={{ uri: photo }} style={styles.photoPreview} /> : <><Ionicons name="camera" size={32} color={colors.textSecondary} /><Text style={styles.photoText}>Add Photo</Text></>}
          </Pressable>
          <Button mode="outlined" icon="navigate" onPress={useLocation} textColor={colors.secondary} style={styles.locBtn}>Use My Location</Button>
          {coords && <Text style={styles.coordText}>✓ {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}</Text>}
          <TextInput label="Address / Landmark" value={address} onChangeText={setAddress} mode="outlined" outlineColor={colors.border} activeOutlineColor={colors.secondary} style={styles.input} outlineStyle={{ borderRadius: radii.md }} />
          <Button mode="contained" onPress={submit} loading={loading} disabled={loading} buttonColor={colors.primary} style={styles.submitBtn} contentStyle={{ height: 52 }}>Submit Report</Button>
        </ScrollView>
      ) : (
        reports.length === 0 ? <EmptyState icon="megaphone" title="No reports" description="You haven't reported any issues yet." /> : (
          <ScrollView contentContainerStyle={{ padding: spacing.md }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchReports().then(() => setRefreshing(false)); }} colors={[colors.primary]} />}>
            {reports.map(r => (
              <Pressable key={r.id} style={[styles.card]} onPress={() => router.push(`/resident-screens/report/${r.id}`)}>
                <View style={styles.cardRow}>
                  <View style={styles.catIcon}><Ionicons name={getReportCategoryInfo(r.category)?.icon ?? 'alert-circle'} size={20} color={colors.primary} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.ref}>{r.report_reference}</Text>
                    <Text style={styles.catName}>{getReportCategoryInfo(r.category)?.label}</Text>
                    <Text style={styles.addr} numberOfLines={1}>{r.address}</Text>
                  </View>
                  <StatusBadge status={r.status} />
                </View>
              </Pressable>
            ))}
          </ScrollView>
        )
      )}
      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={3000}>{snack}</Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  headerTitle: { fontFamily: fonts.title, fontSize: 22, color: colors.text, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  seg: { marginHorizontal: spacing.md, marginBottom: spacing.sm },
  form: { padding: spacing.md, paddingBottom: 48 },
  label: { fontFamily: fonts.subtitle, fontSize: 15, color: colors.text, marginBottom: spacing.sm },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  catChip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderRadius: radii.full, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: 6 },
  catChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  catChipText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.text },
  input: { marginBottom: spacing.md, backgroundColor: '#FFF' },
  photoUpload: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border, borderRadius: radii.lg, height: 120, justifyContent: 'center', alignItems: 'center', marginBottom: spacing.md },
  photoPreview: { width: '100%', height: '100%', borderRadius: radii.lg },
  photoText: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary, marginTop: 4 },
  locBtn: { marginBottom: spacing.sm, borderColor: colors.secondary, borderRadius: radii.md },
  coordText: { fontFamily: fonts.body, fontSize: 13, color: colors.secondary, marginBottom: spacing.md },
  submitBtn: { borderRadius: radii.md, marginTop: spacing.sm },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, marginBottom: spacing.sm, ...shadows.card },
  cardRow: { flexDirection: 'row', alignItems: 'center' },
  catIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.tint, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  ref: { fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.textSecondary, letterSpacing: 0.5 },
  catName: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text },
  addr: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary },
  successContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl, backgroundColor: '#FFF' },
  successCircle: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.tint, justifyContent: 'center', alignItems: 'center', marginBottom: spacing.lg },
  successTitle: { fontFamily: fonts.title, fontSize: 22, color: colors.text, marginBottom: spacing.sm },
  successRef: { fontFamily: fonts.bodySemiBold, fontSize: 20, color: colors.primary, letterSpacing: 0.5, marginBottom: spacing.xl },
});
