import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppNavigator } from './src/navigation/AppNavigator';
import { useAppStore } from './src/store';
import { COLORS } from './src/constants';

export default function App() {
  const { isLoading, loadData } = useAppStore();

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {isLoading ? (
        <View style={styles.loadingContainer}>
          <View style={styles.logoMark}>
            <Text style={styles.logoText}>M</Text>
          </View>
          <Text style={styles.appName}>MelodyLingo</Text>
          <ActivityIndicator color={COLORS.primary} size="small" />
        </View>
      ) : (
        <AppNavigator />
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
    backgroundColor: COLORS.background,
  },
  logoMark: {
    width: 64,
    height: 64,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
  },
  logoText: {
    color: COLORS.text,
    fontSize: 30,
    fontWeight: '800',
  },
  appName: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '700',
  },
});
