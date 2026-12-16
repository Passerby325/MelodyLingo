import 'react-native-gesture-handler';
import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Image, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppNavigator } from './src/navigation/AppNavigator';
import { useAppStore } from './src/store';
import { art, C } from './src/constants';
import { Messages, s, T } from './src/ui/kit';

export default function App() {
  const loading = useAppStore((state) => state.isLoading);
  const load = useAppStore((state) => state.loadData);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <GestureHandlerRootView style={s.flex}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        {loading ? (
          <View style={[s.flex, s.center, { gap: 16, backgroundColor: C.paper }]}>
            <Image source={art.cat} style={{ width: 84, height: 84 }} />
            <T style={s.title}>MelodyLingo</T>
          </View>
        ) : (
          <Messages>
            <AppNavigator />
          </Messages>
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
