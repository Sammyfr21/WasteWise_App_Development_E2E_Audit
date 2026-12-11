import React from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import Ionicons from '@react-native-vector-icons/ionicons';
import { colors, fonts } from '../../constants/theme';

export default function Splash() {
  return (
    <View style={styles.container}>
      <View style={styles.logoWrap}>
        <View style={styles.ring}>
          <Ionicons name="leaf" size={40} color="#FFFFFF" />
        </View>
      </View>
      <Text style={styles.title}>WasteWise</Text>
      <Text style={styles.tagline}>A Cleaner Community Starts With You.</Text>
      <ActivityIndicator size="small" color="#FFFFFF" style={styles.spinner} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.primary, justifyContent: 'center', alignItems: 'center' },
  logoWrap: { marginBottom: 24 },
  ring: { width: 80, height: 80, borderRadius: 20, backgroundColor: colors.accent, justifyContent: 'center', alignItems: 'center' },
  title: { fontFamily: fonts.display, fontSize: 32, color: '#FFFFFF', marginBottom: 8 },
  tagline: { fontFamily: fonts.body, fontSize: 15, color: 'rgba(255,255,255,0.8)' },
  spinner: { position: 'absolute', bottom: 80 },
});
