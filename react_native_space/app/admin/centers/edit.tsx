import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { TextInput as PaperInput, Button, Snackbar, Chip } from 'react-native-paper';
import { Stack, useLocalSearchParams, router } from 'expo-router';
import { supabase } from '../../../src/lib/supabase';
import LoadingState from '../../../src/components/LoadingState';
import { colors, fonts, spacing, radii, shadows } from '../../../constants/theme';
import { COMMUNITIES, WASTE_CATEGORIES } from '../../../src/lib/utils';
import type { Community } from '../../../src/types';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function AdminCenterEdit() {
  const { id = '' } = useLocalSearchParams();
  const isEdit = !!id;
  const [loading, setLoading] = useState(!!id);
  const [saving, setSaving] = useState(false);
  const [snack, setSnack] = useState('');

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [community, setCommunity] = useState<Community>('Tarkwa');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [materials, setMaterials] = useState<string[]>([]);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [description, setDescription] = useState('');
  const [hours, setHours] = useState<Record<string, { open: string; close: string } | null>>({});

  const fetchCenter = useCallback(async () => {
    if (!id) return;
    const { data } = await supabase.from('recycling_centers').select('*').eq('id', id).single();
    if (data) {
      setName(data?.name ?? ''); setAddress(data?.address ?? '');
      setCommunity(data?.community ?? 'Tarkwa'); setLat(String(data?.latitude ?? ''));
      setLng(String(data?.longitude ?? '')); setMaterials(data?.accepted_materials ?? []);
      setPhone(data?.phone ?? ''); setEmail(data?.email ?? '');
      setDescription(data?.description ?? ''); setHours(data?.opening_hours ?? {});
    }
    setLoading(false);
  }, [id]);

  useEffect(() => { fetchCenter(); }, [fetchCenter]);

  const toggleMaterial = (m: string) => {
    setMaterials(prev => prev.includes(m) ? prev.filter(x => x !== m) : [...prev, m]);
  };

  const setHourField = (day: string, field: 'open' | 'close', val: string) => {
    setHours(prev => {
      const existing = prev[day] ?? { open: '08:00', close: '17:00' };
      return { ...prev, [day]: { ...existing, [field]: val } };
    });
  };

  const toggleDay = (day: string) => {
    setHours(prev => {
      if (prev[day]) { const next = { ...prev }; delete next[day]; return next; }
      return { ...prev, [day]: { open: '08:00', close: '17:00' } };
    });
  };

  const save = async () => {
    if (!name.trim() || !address.trim()) { setSnack('Name and address are required'); return; }
    setSaving(true);
    const payload = {
      name: name.trim(), address: address.trim(), community,
      latitude: parseFloat(lat) || 0, longitude: parseFloat(lng) || 0,
      accepted_materials: materials, phone: phone.trim() || null,
      email: email.trim() || null, description: description.trim() || null,
      opening_hours: hours,
    };
    let error;
    if (isEdit) {
      ({ error } = await supabase.from('recycling_centers').update(payload).eq('id', id));
    } else {
      ({ error } = await supabase.from('recycling_centers').insert(payload));
    }
    setSaving(false);
    if (error) { setSnack(error.message); return; }
    setSnack(isEdit ? 'Center updated' : 'Center created');
    setTimeout(() => router.back(), 800);
  };

  if (loading) return <><Stack.Screen options={{ title: 'Edit Center' }} /><LoadingState /></>;

  return (
    <>
      <Stack.Screen options={{ title: isEdit ? 'Edit Center' : 'Add Center' }} />
      <ScrollView style={styles.root} contentContainerStyle={{ padding: spacing.md, paddingBottom: 48 }}>
        <PaperInput label="Center Name *" value={name} onChangeText={setName} mode="outlined" style={styles.input} />
        <PaperInput label="Address *" value={address} onChangeText={setAddress} mode="outlined" style={styles.input} />

        <Text style={styles.label}>Community</Text>
        <View style={styles.chipRow}>
          {COMMUNITIES.map(c => <Chip key={c} selected={community === c} onPress={() => setCommunity(c as Community)} style={styles.chip}>{c}</Chip>)}
        </View>

        <View style={styles.row}>
          <PaperInput label="Latitude" value={lat} onChangeText={setLat} mode="outlined" keyboardType="numeric" style={[styles.input, { flex: 1 }]} />
          <PaperInput label="Longitude" value={lng} onChangeText={setLng} mode="outlined" keyboardType="numeric" style={[styles.input, { flex: 1 }]} />
        </View>

        <Text style={styles.label}>Accepted Materials</Text>
        <View style={styles.chipRow}>
          {WASTE_CATEGORIES.map(w => (
            <Chip key={w.key} selected={materials.includes(w.key)} onPress={() => toggleMaterial(w.key)} style={styles.chip}>{w.label}</Chip>
          ))}
        </View>

        <Text style={styles.label}>Opening Hours</Text>
        {WEEKDAYS.map(day => (
          <Pressable key={day} style={styles.dayRow} onPress={() => toggleDay(day)}>
            <View style={[styles.dayCheck, hours[day] ? styles.dayCheckActive : null]}>
              {hours[day] ? <Text style={{ color: '#FFF', fontSize: 12 }}>✓</Text> : null}
            </View>
            <Text style={styles.dayLabel}>{day}</Text>
            {hours[day] ? (
              <View style={styles.timeRow}>
                <PaperInput label="Open" value={hours[day]?.open ?? ''} onChangeText={v => setHourField(day, 'open', v)} mode="outlined" dense style={styles.timeInput} />
                <Text style={styles.timeDash}>–</Text>
                <PaperInput label="Close" value={hours[day]?.close ?? ''} onChangeText={v => setHourField(day, 'close', v)} mode="outlined" dense style={styles.timeInput} />
              </View>
            ) : <Text style={styles.closed}>Closed</Text>}
          </Pressable>
        ))}

        <PaperInput label="Phone" value={phone} onChangeText={setPhone} mode="outlined" keyboardType="phone-pad" style={styles.input} />
        <PaperInput label="Email" value={email} onChangeText={setEmail} mode="outlined" keyboardType="email-address" style={styles.input} />
        <PaperInput label="Description" value={description} onChangeText={setDescription} mode="outlined" multiline numberOfLines={3} style={styles.input} />

        <Button mode="contained" onPress={save} loading={saving} disabled={saving} buttonColor={colors.primary} style={styles.saveBtn}>Save Center</Button>
      </ScrollView>
      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={3000}>{snack}</Snackbar>
    </>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  input: { marginBottom: spacing.sm, backgroundColor: colors.surface },
  label: { fontFamily: fonts.subtitle, fontSize: 14, color: colors.text, marginBottom: spacing.xs, marginTop: spacing.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm },
  chip: { marginBottom: 4 },
  row: { flexDirection: 'row', gap: spacing.sm },
  dayRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  dayCheck: { width: 22, height: 22, borderRadius: 4, borderWidth: 2, borderColor: colors.border, justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  dayCheckActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayLabel: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.text, width: 90 },
  timeRow: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 4 },
  timeInput: { flex: 1, backgroundColor: colors.surface },
  timeDash: { fontFamily: fonts.body, color: colors.textSecondary },
  closed: { fontFamily: fonts.caption, fontSize: 12, color: colors.textSecondary },
  saveBtn: { borderRadius: radii.md, marginTop: spacing.lg },
});
