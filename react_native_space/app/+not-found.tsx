import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Button } from 'react-native-paper';
import { router } from 'expo-router';
import { colors, fonts } from '../constants/theme';

export default function NotFound() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Page not found</Text>
      <Button mode="contained" onPress={() => router.replace('/')} buttonColor={colors.primary}>Go Home</Button>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  title: { fontFamily: fonts.title, fontSize: 22, color: colors.text, marginBottom: 24 },
});
