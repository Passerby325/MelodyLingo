import React from 'react';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { Platform } from 'react-native';
import { C } from '../constants';
import { Routes } from './types';
import { Home } from '../screens/Home';
import { Library, SongScreen } from '../screens/Library';
import { WordScreen, Words } from '../screens/Words';
import { Practice } from '../screens/Practice';
import { Review } from '../screens/Review';
import { Session } from '../screens/Session';
import { SettingsScreen } from '../screens/Settings';
import { ImportScreen } from '../screens/Import';
import { Lesson } from '../screens/Lesson';

const Stack = createStackNavigator<Routes>();
const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.paper } };
export function AppNavigator() {
  return (
    <NavigationContainer theme={theme} documentTitle={{ formatter: () => 'MelodyLingo · 歌词学英语' }}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: Platform.OS === 'web' ? 'none' : 'default',
          cardStyle: {
            backgroundColor: C.paper,
            ...Platform.select({ web: { height: '100%' as const, overflow: 'hidden' as const } }),
          },
        }}
      >
        <Stack.Screen name="Home" component={Home} />
        <Stack.Screen name="Lesson" component={Lesson} />
        <Stack.Screen name="Library" component={Library} />
        <Stack.Screen name="Song" component={SongScreen} />
        <Stack.Screen name="Words" component={Words} />
        <Stack.Screen name="Word" component={WordScreen} />
        <Stack.Screen name="Arena" component={Practice} />
        <Stack.Screen name="Practice" component={Practice} />
        <Stack.Screen name="Session" component={Session} />
        <Stack.Screen name="Review" component={Review} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="Import" component={ImportScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
