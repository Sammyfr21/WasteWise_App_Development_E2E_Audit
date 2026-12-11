import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Button } from 'react-native-paper';
import Ionicons from '@react-native-vector-icons/ionicons';
import { useAuth } from '../src/context/AuthContext';
import { colors, fonts, spacing } from '../constants/theme';

export default function Suspended() {
  const { signOut } = useAuth();
  return (
    <View style={styles.container}>
      <View style={styles.iconCircle}><Ionicons name="ban" size={48} color={colors.error} /></View>
      <Text style={styles.title}>Account Suspended</Text>
      <Text style={styles.body}>Contact your WasteWise administrator.</Text>
      <Button mode="outlined" onPress={signOut} textColor={colors.error} style={styles.btn}>Log Out</Button>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl, backgroundColor: '#FFF' },
  iconCircle: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#FFEBEE', justifyContent: 'center', alignItems: 'center', marginBottom: spacing.lg },
  title: { fontFamily: fonts.title, fontSize: 22, color: colors.text, marginBottom: spacing.sm },
  body: { fontFamily: fonts.body, fontSize: 15, color: colors.textSecondary, marginBottom: spacing.xl },
  btn: { borderColor: colors.error, borderRadius: 12 },
});
