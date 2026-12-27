import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, KeyboardAvoidingView, Platform } from 'react-native';
import { TextInput, Button, Snackbar } from 'react-native-paper';
import { Stack, router } from 'expo-router';
import MaterialDesignIcons from '@react-native-vector-icons/material-design-icons';
import Ionicons from '@react-native-vector-icons/ionicons';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { Image } from 'expo-image';
import { useAuth } from '../../../src/context/AuthContext';
import { supabase } from '../../../src/lib/supabase';
import { uploadImageFromUri } from '../../../src/lib/storage';
import { colors, fonts, spacing, radii, shadows } from '../../../constants/theme';
import { WASTE_CATEGORIES, TIME_SLOTS } from '../../../src/lib/utils';
import type { WasteCategory, TimeSlot } from '../../../src/types';

export default function NewRequest() {
  const { session, profile } = useAuth();
  const uid = session?.user?.id;
  const [category, setCategory] = useState<WasteCategory | ''>('');
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [address, setAddress] = useState(profile?.address ?? '');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedDate, setSelectedDate] = useState('');
  const [slot, setSlot] = useState<TimeSlot | ''>('');
  const [instructions, setInstructions] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [snack, setSnack] = useState('');
  const [successRef, setSuccessRef] = useState('');
  const [successId, setSuccessId] = useState('');

  // Build next 30 days excluding Sundays
  const dates: Date[] = [];
  for (let i = 1; i <= 30; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    if (d.getDay() !== 0) dates.push(d);
  }

  const useMyLocation = async () => {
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

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!result.canceled) setPhoto(result.assets?.[0]?.uri ?? null);
  };

  const submit = async () => {
    if (!category || !description || !address || !selectedDate || !slot) { setSnack('Please fill all required fields.'); return; }
    if (!uid || !profile?.community) { setSnack('Your profile is still loading. Please try again.'); return; }
    setLoading(true);
    try {
      let photoPath: string | null = null;
      if (photo) {
        const path = `${uid}/${Date.now()}.jpg`;
        photoPath = await uploadImageFromUri('request-photos', path, photo);
      }
      const { data, error } = await supabase.from('waste_collection_requests').insert({
        user_id: uid,
        waste_category: category,
        waste_description: description,
        quantity,
        address,
        community: profile?.community,
        latitude: coords?.lat ?? null,
        longitude: coords?.lng ?? null,
        preferred_date: selectedDate,
        preferred_time_slot: slot,
        additional_instructions: instructions || null,
        photo_path: photoPath,
      }).select('id, request_reference').single();
      if (error) throw error;
      setSuccessRef(data?.request_reference ?? '');
      setSuccessId(data?.id ?? '');
    } catch (error) {
      setSnack(error instanceof Error ? error.message : 'Could not submit your request. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (successRef) {
    return (
      <View style={styles.successWrap}>
        <Stack.Screen options={{ title: 'Request Submitted' }} />
        <View style={styles.successCircle}><Ionicons name="checkmark-circle" size={64} color={colors.accent} /></View>
        <Text style={styles.successTitle}>Request Submitted</Text>
        <Text style={styles.successRef}>{successRef}</Text>
        <Button mode="contained" onPress={() => router.replace(`/resident-screens/request/${successId}`)} buttonColor={colors.primary} style={styles.btn}>Track Request</Button>
        <Button mode="outlined" onPress={() => router.replace('/resident/')} textColor={colors.primary} style={[styles.btn, { marginTop: 8 }]}>Back to Home</Button>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <Stack.Screen options={{ title: 'Request Collection' }} />
      <ScrollView style={styles.root} contentContainerStyle={{ paddingBottom: 100 }} keyboardShouldPersistTaps="handled">
        {/* Waste type */}
        <View style={styles.section}>
          <Text style={styles.sLabel}>Waste Type</Text>
          <View style={styles.catGrid}>
            {WASTE_CATEGORIES.map(c => (
              <Pressable key={c.key} style={[styles.catTile, category === c.key && styles.catTileActive]} onPress={() => setCategory(c.key)}>
                <MaterialDesignIcons name={c.icon} size={24} color={category === c.key ? colors.primary : colors.textSecondary} />
                <Text style={[styles.catTileText, category === c.key && { color: colors.primary }]}>{c.label}</Text>
                {category === c.key && <View style={styles.catCheck}><Ionicons name="checkmark" size={14} color="#FFF" /></View>}
              </Pressable>
            ))}
          </View>
        </View>

        {/* Details */}
        <View style={styles.section}>
          <Text style={styles.sLabel}>Details</Text>
          <TextInput label="Description" value={description} onChangeText={setDescription} mode="outlined" multiline numberOfLines={3} outlineColor={colors.border} activeOutlineColor={colors.secondary} style={styles.input} outlineStyle={{ borderRadius: radii.md }} />
          <View style={styles.qtyRow}>
            <Text style={styles.qtyLabel}>Estimated bags</Text>
            <Pressable onPress={() => setQuantity(Math.max(1, quantity - 1))} style={styles.qtyBtn}><Text style={styles.qtyBtnText}>−</Text></Pressable>
            <Text style={styles.qtyVal}>{quantity}</Text>
            <Pressable onPress={() => setQuantity(Math.min(50, quantity + 1))} style={styles.qtyBtn}><Text style={styles.qtyBtnText}>+</Text></Pressable>
          </View>
        </View>

        {/* Location */}
        <View style={styles.section}>
          <Text style={styles.sLabel}>Location</Text>
          <TextInput label="Address" value={address} onChangeText={setAddress} mode="outlined" outlineColor={colors.border} activeOutlineColor={colors.secondary} style={styles.input} outlineStyle={{ borderRadius: radii.md }} />
          <Button mode="outlined" icon="crosshairs-gps" onPress={useMyLocation} textColor={colors.secondary} style={styles.locBtn}>Use My Location</Button>
          {coords && <Text style={styles.coordText}>✓ {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}</Text>}
        </View>

        {/* Schedule */}
        <View style={styles.section}>
          <Text style={styles.sLabel}>Schedule</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            {dates.map(d => {
              const ds = d.toISOString().split('T')[0] ?? '';
              const sel = ds === selectedDate;
              return (
                <Pressable key={ds} style={[styles.dayPill, sel && styles.dayPillActive]} onPress={() => setSelectedDate(ds)}>
                  <Text style={[styles.dayName, sel && { color: '#FFF' }]}>{d.toLocaleDateString('en-GB', { weekday: 'short' })}</Text>
                  <Text style={[styles.dayNum, sel && { color: '#FFF' }]}>{d.getDate()}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          <View style={styles.slotRow}>
            {TIME_SLOTS.map(s => (
              <Pressable key={s.key} style={[styles.slotChip, slot === s.key && styles.slotChipActive]} onPress={() => setSlot(s.key)}>
                <Text style={[styles.slotText, slot === s.key && { color: '#FFF' }]}>{s.label}</Text>
                <Text style={[styles.slotRange, slot === s.key && { color: 'rgba(255,255,255,0.8)' }]}>{s.range}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Instructions */}
        <View style={styles.section}>
          <TextInput label="Additional instructions (optional)" value={instructions} onChangeText={setInstructions} mode="outlined" multiline outlineColor={colors.border} activeOutlineColor={colors.secondary} style={styles.input} outlineStyle={{ borderRadius: radii.md }} />
        </View>

        {/* Photo */}
        <View style={styles.section}>
          <Pressable style={styles.photoUpload} onPress={pickPhoto}>
            {photo ? <Image source={{ uri: photo }} style={styles.photoPreview} /> : <><Ionicons name="camera" size={32} color={colors.textSecondary} /><Text style={styles.photoText}>Add Photo (optional)</Text></>}
          </Pressable>
          {photo && <Pressable onPress={() => setPhoto(null)}><Text style={styles.removePhoto}>Remove</Text></Pressable>}
        </View>
      </ScrollView>
      {/* Sticky submit */}
      <View style={styles.stickyBar}>
        <Button mode="contained" onPress={submit} loading={loading} disabled={loading} buttonColor={colors.primary} style={styles.submitBtn} contentStyle={{ height: 52 }}>Submit Collection Request</Button>
      </View>
      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={3000}>{snack}</Snackbar>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  section: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, marginHorizontal: spacing.md, marginTop: spacing.md },
  sLabel: { fontFamily: fonts.subtitle, fontSize: 16, color: colors.text, marginBottom: spacing.sm },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  catTile: { width: '23%' as any, minWidth: 70, backgroundColor: colors.background, borderRadius: radii.md, padding: spacing.sm, alignItems: 'center', borderWidth: 1.5, borderColor: 'transparent', flexGrow: 1 },
  catTileActive: { borderColor: colors.primary, backgroundColor: colors.tint },
  catTileText: { fontFamily: fonts.caption, fontSize: 11, color: colors.textSecondary, marginTop: 4, textAlign: 'center' },
  catCheck: { position: 'absolute', top: 4, right: 4, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.accent, justifyContent: 'center', alignItems: 'center' },
  input: { marginBottom: spacing.sm, backgroundColor: '#FFF' },
  qtyRow: { flexDirection: 'row', alignItems: 'center', marginTop: spacing.sm },
  qtyLabel: { fontFamily: fonts.body, fontSize: 14, color: colors.text, flex: 1 },
  qtyBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.tint, justifyContent: 'center', alignItems: 'center' },
  qtyBtnText: { fontFamily: fonts.title, fontSize: 20, color: colors.primary },
  qtyVal: { fontFamily: fonts.subtitle, fontSize: 18, color: colors.text, marginHorizontal: 16 },
  locBtn: { borderColor: colors.secondary, borderRadius: radii.md, marginBottom: spacing.sm },
  coordText: { fontFamily: fonts.body, fontSize: 13, color: colors.secondary },
  dayPill: { width: 56, height: 68, borderRadius: radii.md, backgroundColor: colors.surface, justifyContent: 'center', alignItems: 'center', marginRight: 8, borderWidth: 1, borderColor: colors.border },
  dayPillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayName: { fontFamily: fonts.caption, fontSize: 11, color: colors.textSecondary },
  dayNum: { fontFamily: fonts.subtitle, fontSize: 18, color: colors.text },
  slotRow: { flexDirection: 'row', gap: spacing.sm },
  slotChip: { flex: 1, backgroundColor: colors.surface, borderRadius: radii.md, padding: spacing.sm, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  slotChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  slotText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.text },
  slotRange: { fontFamily: fonts.caption, fontSize: 10, color: colors.textSecondary },
  photoUpload: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border, borderRadius: radii.lg, height: 100, justifyContent: 'center', alignItems: 'center' },
  photoPreview: { width: '100%', height: '100%', borderRadius: radii.lg },
  photoText: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary, marginTop: 4 },
  removePhoto: { fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.error, textAlign: 'center', marginTop: 4 },
  stickyBar: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: colors.surface, padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  submitBtn: { borderRadius: radii.md },
  btn: { borderRadius: radii.md, minWidth: 200 },
  successWrap: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl, backgroundColor: '#FFF' },
  successCircle: { marginBottom: spacing.lg },
  successTitle: { fontFamily: fonts.title, fontSize: 24, color: colors.text, marginBottom: spacing.sm },
  successRef: { fontFamily: fonts.bodySemiBold, fontSize: 22, color: colors.primary, letterSpacing: 0.5, marginBottom: spacing.xl },
});
