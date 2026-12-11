import React, { useState, useRef } from 'react';
import { View, Text, StyleSheet, FlatList, useWindowDimensions, Pressable } from 'react-native';
import { Button } from 'react-native-paper';
import { Redirect } from 'expo-router';
import Ionicons from '@react-native-vector-icons/ionicons';
import { useOnboarding } from '../src/context/OnboardingContext';
import { colors, fonts, spacing } from '../constants/theme';
import type { ComponentProps } from 'react';

type IoniconsName = ComponentProps<typeof Ionicons>['name'];

const slides: { icon: IoniconsName; title: string; body: string }[] = [
  { icon: 'trash-bin', title: 'Request waste collection', body: 'Book a pickup in under a minute.' },
  { icon: 'navigate', title: 'Track your collector', body: 'Live status from pending to completed.' },
  { icon: 'megaphone', title: 'Report environmental problems', body: 'Illegal dumping, overflowing bins, blocked drains.' },
  { icon: 'leaf', title: 'Recycle responsibly', body: 'Keep communities clean and green.' },
];

export default function Onboarding() {
  const { isOnboarded, complete } = useOnboarding();
  const { width } = useWindowDimensions();
  const [idx, setIdx] = useState(0);
  const flatRef = useRef<FlatList>(null);

  if (isOnboarded) return <Redirect href="/" />;

  const goNext = () => {
    if (idx >= slides.length - 1) { complete(); return; }
    flatRef.current?.scrollToIndex({ index: idx + 1, animated: true });
  };

  return (
    <View style={styles.root}>
      <FlatList
        ref={flatRef}
        data={slides}
        horizontal pagingEnabled showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={e => setIdx(Math.round(e.nativeEvent.contentOffset.x / width))}
        keyExtractor={(_, i) => String(i)}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width }]}>
            <View style={styles.top}>
              <View style={styles.outerCircle}><View style={styles.innerCircle}><Ionicons name={item.icon} size={60} color={colors.primary} /></View></View>
            </View>
            <View style={styles.bottom}>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.body}>{item.body}</Text>
            </View>
          </View>
        )}
      />
      <View style={styles.dots}>
        {slides.map((_, i) => <View key={i} style={[styles.dot, i === idx && styles.dotActive]} />)}
      </View>
      <View style={styles.nav}>
        {idx < slides.length - 1 ? (
          <>
            <Pressable onPress={complete}><Text style={styles.skip}>Skip</Text></Pressable>
            <Button mode="contained" onPress={goNext} buttonColor={colors.primary} style={styles.btn}>Next</Button>
          </>
        ) : (
          <Button mode="contained" onPress={complete} buttonColor={colors.primary} style={[styles.btn, { flex: 1 }]}>Get Started</Button>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FFF' },
  slide: { flex: 1 },
  top: { flex: 0.55, backgroundColor: colors.tint, justifyContent: 'center', alignItems: 'center' },
  outerCircle: { width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(139,195,74,0.15)', justifyContent: 'center', alignItems: 'center' },
  innerCircle: { width: 100, height: 100, borderRadius: 50, backgroundColor: '#FFF', justifyContent: 'center', alignItems: 'center' },
  bottom: { flex: 0.45, paddingHorizontal: 32, paddingTop: 40, alignItems: 'center' },
  title: { fontFamily: fonts.title, fontSize: 24, color: colors.text, textAlign: 'center', marginBottom: 12 },
  body: { fontFamily: fonts.body, fontSize: 15, color: colors.textSecondary, textAlign: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', marginBottom: 16 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border, marginHorizontal: 4 },
  dotActive: { backgroundColor: colors.primary, width: 24 },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingBottom: 40 },
  skip: { fontFamily: fonts.bodyMedium, fontSize: 16, color: colors.textSecondary },
  btn: { borderRadius: 12, minWidth: 120 },
});
