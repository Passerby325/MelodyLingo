import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { COLORS } from '../constants';
import { extractVocabulary } from '../services/gemini';
import { useAppStore } from '../store';
import { ExtractedVocabulary, Song } from '../types';

interface FactoryScreenProps {
  navigation: any;
}

export const FactoryScreen: React.FC<FactoryScreenProps> = ({ navigation }) => {
  const [songTitle, setSongTitle] = useState('');
  const [lyrics, setLyrics] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState('');
  const [progressPercent, setProgressPercent] = useState(0);
  
  const { importSongVocabulary, blacklist, settings } = useAppStore();
  const activeApiKey =
    settings.apiProvider === 'gemini'
      ? settings.geminiApiKey
      : settings.apiProvider === 'nvidia'
        ? settings.nvidiaApiKey
        : settings.opencodeApiKey;
  const isAiReady = Boolean(activeApiKey);

  const handleProcess = async () => {
    if (!songTitle.trim() || !lyrics.trim()) {
      Alert.alert('Error', 'Please fill in song title and lyrics');
      return;
    }

    setIsProcessing(true);
    setProgress('AI is analyzing lyrics...');
    setProgressPercent(5);

    try {
      const blacklistWords = blacklist.map((b) => b.word);
      
      const mergeShortLines = (lines: string[]): string[] => {
        const result: string[] = [];
        for (const line of lines) {
          const chineseCharCount = line.replace(/[^\u4e00-\u9fa5]/g, '').length;
          if (chineseCharCount < 6 && result.length > 0) {
            result[result.length - 1] = result[result.length - 1] + ' ' + line;
          } else {
            result.push(line);
          }
        }
        return result;
      };
      
      const lines = lyrics.split('\n').filter(line => line.trim());
      const mergedLines = mergeShortLines(lines);
      const uniqueLyrics = [...new Set(mergedLines)].join('\n');
      
      const allWords: ExtractedVocabulary[] = [];
      let requestCount = 0;
      const maxRequests = 3;

      while (requestCount < maxRequests) {
        requestCount++;
        const progressBase = Math.floor((requestCount / maxRequests) * 60);
        setProgressPercent(10 + progressBase);
        setProgress(`AI is extracting words... (${requestCount}/${maxRequests})`);
        
        const result = await extractVocabulary(uniqueLyrics, songTitle, blacklistWords, settings);
        
        if (result.error) {
          Alert.alert('API请求失败', result.error);
          return;
        }
        
        if (result.words.length === 0) {
          break;
        }

        for (const w of result.words) {
          if (!allWords.some(existing => existing.word.toLowerCase() === w.word.toLowerCase())) {
            allWords.push(w);
          }
        }

        if (result.words.length < 10) {
          break;
        }

        if (allWords.length >= 25) {
          break;
        }
      }

      setProgressPercent(75);
      setProgress(`Found ${allWords.length} B2+ words`);

      const songId = Date.now().toString();
      const newSong: Song = {
        id: songId,
        title: songTitle,
        artist: '',
        language: 'en',
        lyrics: lyrics,
        status: 'completed',
        createdAt: Date.now(),
      };
      setProgressPercent(85);
      await importSongVocabulary(newSong, allWords);
      setProgressPercent(95);

      setProgressPercent(100);
      setProgress('Done!');

      setTimeout(() => {
        Alert.alert('Success', `Extracted ${allWords.length} words!`);
        setSongTitle('');
        setLyrics('');
        setProgress('');
        setProgressPercent(0);
        navigation.navigate('Treasury');
      }, 500);
    } catch (error) {
      console.error('Processing error:', error);
      Alert.alert('Error', 'Failed to process lyrics');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>MELODYLINGO</Text>
          <Text style={styles.title}>Import a song</Text>
          <Text style={styles.subtitle}>Turn lyrics you love into vocabulary you remember.</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.setupCard, isAiReady && styles.setupCardReady]}>
          <View style={styles.setupCopy}>
            <Text style={styles.setupTitle}>
              {isAiReady ? 'AI is ready' : 'Connect an AI provider'}
            </Text>
            <Text style={styles.setupText}>
              {isAiReady
                ? `${settings.apiProvider} · ${settings.aiStyle} style`
                : 'Add an API key before importing your first song.'}
            </Text>
          </View>
          <TouchableOpacity style={styles.setupButton} onPress={() => navigation.navigate('Control')}>
            <Text style={styles.setupButtonText}>{isAiReady ? 'Manage' : 'Set up'}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Song Title</Text>
          <TextInput
            style={styles.input}
            value={songTitle}
            onChangeText={setSongTitle}
            placeholder="Enter song title"
            placeholderTextColor={COLORS.textMuted}
            editable={Boolean(!isProcessing)}
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Lyrics</Text>
          <TextInput
            style={[styles.input, styles.lyricsInput]}
            value={lyrics}
            onChangeText={setLyrics}
            placeholder="Paste lyrics here..."
            placeholderTextColor={COLORS.textMuted}
            multiline
            numberOfLines={8}
            textAlignVertical="top"
            editable={Boolean(!isProcessing)}
          />
        </View>

        {isProcessing && (
          <View style={styles.progressContainer}>
            <ActivityIndicator color={COLORS.primary} size="small" />
            <Text style={styles.progressText}>{progress}</Text>
            <View style={styles.progressBarContainer}>
              <View style={[styles.progressBar, { width: `${progressPercent}%` }]} />
            </View>
            <Text style={styles.progressPercent}>{progressPercent}%</Text>
          </View>
        )}

        <TouchableOpacity
          style={[styles.button, isProcessing && styles.buttonDisabled]}
          onPress={handleProcess}
          disabled={isProcessing}
        >
          <Text style={styles.buttonText}>
            {isProcessing ? 'Processing...' : 'Create vocabulary set'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: 20,
    paddingTop: 60,
  },
  historyButton: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  historyButtonText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '500',
  },
  content: {
    padding: 20,
    paddingTop: 10,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 8,
  },
  eyebrow: {
    marginBottom: 8,
    color: COLORS.secondary,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.8,
  },
  subtitle: {
    fontSize: 16,
    color: COLORS.textSecondary,
    marginBottom: 0,
  },
  setupCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 22,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.warning,
    backgroundColor: COLORS.surface,
  },
  setupCardReady: {
    borderColor: COLORS.success,
  },
  setupCopy: {
    flex: 1,
    paddingRight: 12,
  },
  setupTitle: {
    marginBottom: 3,
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '700',
  },
  setupText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  setupButton: {
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceLight,
  },
  setupButtonText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  input: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  lyricsInput: {
    height: 200,
  },
  progressContainer: {
    alignItems: 'center',
    marginBottom: 20,
    gap: 10,
  },
  progressText: {
    color: COLORS.textSecondary,
    fontSize: 14,
  },
  progressBarContainer: {
    width: '100%',
    height: 8,
    backgroundColor: COLORS.surfaceLight,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 4,
  },
  progressPercent: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: '600',
  },
  button: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    padding: 18,
    alignItems: 'center',
    marginTop: 10,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '600',
  },
});
