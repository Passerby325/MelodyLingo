import { useNavigation } from '@react-navigation/native';
import type { StackNavigationProp, StackScreenProps } from '@react-navigation/stack';
import type { PracticeMode } from '../domain/practice';
import type { Question } from '../domain/session';

export type Routes = {
  Home: undefined;
  Library: { tab?: '我的曲库' | '精选曲目' } | undefined;
  Words: { songId?: string } | undefined;
  Arena: { mode?: '4choice' | 'fill'; songId?: string; ids?: string[] } | undefined;
  Practice: { mode?: PracticeMode; songId?: string; ids?: string[]; customize?: boolean } | undefined;
  Review: undefined;
  Settings: { ai?: boolean } | undefined;
  Lesson: { id: string; intro?: boolean };
  Song: { id: string };
  Word: { id: string };
  Import: undefined;
  Session: { questions: Question[]; ai: boolean; fresh: boolean };
};
export type Main = 'Home' | 'Library' | 'Words' | 'Practice' | 'Review' | 'Settings';
export type Props<T extends keyof Routes> = StackScreenProps<Routes, T>;
export const useNav = () => useNavigation<StackNavigationProp<Routes>>();
