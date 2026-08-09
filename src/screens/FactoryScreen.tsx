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
  Platform,
} from 'react-native';
import { COLORS } from '../constants';
import { getAIProviderCapability, resolveAIProvider } from '../domain/aiProvider';
import {
  collectVocabulary,
  createImportedSong,
  partitionVocabularyByTranslation,
} from '../domain/importPipeline';
import { extractVocabularyFromTranslation, translateLyrics } from '../services/gemini';
import { useAppStore } from '../store';
import { ExtractedVocabulary, Song } from '../types';

interface FactoryScreenProps {
  navigation: any;
}

interface PendingImport {
  song: Song;
  words: ExtractedVocabulary[];
}

export const FactoryScreen: React.FC<FactoryScreenProps> = ({ navigation }) => {
  const [songTitle, setSongTitle] = useState('');
  const [lyrics, setLyrics] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState('');
  const [progressPercent, setProgressPercent] = useState(0);
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  
  const { importSongVocabulary, blacklist, settings } = useAppStore();
  const activeProvider = resolveAIProvider(settings);
  const providerCapability = getAIProviderCapability(settings.apiProvider, Platform.OS);
  const isAiReady = providerCapability.supported && Boolean(activeProvider.apiKey);

  const handleProcess = async () => {
    if (!songTitle.trim() || !lyrics.trim()) {
      Alert.alert('Error', 'Please fill in song title and lyrics');
      return;
    }

    setIsProcessing(true);
    setProgress('AI is translating the full lyrics...');
    setProgressPercent(5);

    try {
      const blacklistWords = blacklist.map((b) => b.word);

      const translation = await translateLyrics(lyrics, settings.aiStyle, settings);
      if (translation.error) {
        Alert.alert('Translation failed', translation.error);
        return;
      }

      setProgressPercent(25);
      setProgress('Translation ready. AI is extracting words...');

      const collection = await collectVocabulary(
        (excludedWords) =>
          extractVocabularyFromTranslation(
            lyrics,
            translation.text,
            songTitle,
            excludedWords,
            settings
          ),
        blacklistWords,
        {
          onRequest: (requestNumber, maxRequests) => {
            const progressBase = Math.floor((requestNumber / maxRequests) * 65);
            setProgressPercent(25 + progressBase);
            setProgress(`AI is extracting words... (${requestNumber}/${maxRequests})`);
          },
        }
      );

      if (collection.status === 'error') {
        Alert.alert('AI request failed', collection.error);
        return;
      }

      if (collection.status === 'empty') {
        Alert.alert('No vocabulary found', 'Try longer lyrics or a different translation style.');
        return;
      }

      const allWords = collection.words;

      setProgressPercent(95);
      setProgress(`Found ${allWords.length} B2+ words`);

      const createdAt = Date.now();
      const newSong = createImportedSong(
        { title: songTitle, lyrics, translatedLyrics: translation.text },
        { id: createdAt.toString(), createdAt }
      );
      setProgressPercent(100);
      setProgress('Ready to review');
      setPendingImport({ song: newSong, words: allWords });
    } catch (error) {
      console.error('Processing error:', error);
      Alert.alert('Error', 'Failed to process lyrics');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingImport || pendingImport.words.length === 0) return;

    const { validWords, invalidWords } = partitionVocabularyByTranslation(
      pendingImport.words,
      pendingImport.song.translatedLyrics ?? ''
    );
    if (invalidWords.length > 0) {
      setPendingImport({ ...pendingImport, words: validWords });
      Alert.alert(
        'Vocabulary updated',
        `Your translation edits removed ${invalidWords.length} matching ${
          invalidWords.length === 1 ? 'word' : 'words'
        }: ${invalidWords.map(({ word }) => word).join(', ')}. Review the updated list before saving.`
      );
      return;
    }

    setIsProcessing(true);
    try {
      await importSongVocabulary(pendingImport.song, pendingImport.words);
      Alert.alert('Saved', `Added ${pendingImport.words.length} words to your library.`);
      setPendingImport(null);
      setSongTitle('');
      setLyrics('');
      setProgress('');
      setProgressPercent(0);
      navigation.navigate('Treasury');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      Alert.alert('Could not save', errorMessage);
    } finally {
      setIsProcessing(false);
    }
  };

  if (pendingImport) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>REVIEW</Text>
            <Text style={styles.title}>{pendingImport.song.title}</Text>
            <Text style={styles.subtitle}>Check the translation and vocabulary before saving.</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.previewSection}>
            <Text style={styles.previewLabel}>Original lyrics</Text>
            <Text style={styles.previewLyrics}>{pendingImport.song.lyrics}</Text>
          </View>

          <View style={styles.previewSection}>
            <Text style={styles.previewLabel}>English translation</Text>
            <TextInput
              style={[styles.input, styles.previewTranslation]}
              value={pendingImport.song.translatedLyrics ?? ''}
              onChangeText={(translatedLyrics) =>
                setPendingImport((current) =>
                  current
                    ? { ...current, song: { ...current.song, translatedLyrics } }
                    : current
                )
              }
              multiline
              textAlignVertical="top"
            />
          </View>

          <View style={styles.previewSection}>
            <Text style={styles.previewLabel}>Vocabulary ({pendingImport.words.length})</Text>
            {pendingImport.words.map((word) => (
              <View key={word.word.toLowerCase()} style={styles.previewWord}>
                <View style={styles.previewWordCopy}>
                  <Text style={styles.previewWordTitle}>{word.word}</Text>
                  <Text style={styles.previewWordMeaning}>{word.meaning}</Text>
                </View>
                <TouchableOpacity
                  style={styles.removeWordButton}
                  onPress={() =>
                    setPendingImport((current) =>
                      current
                        ? {
                            ...current,
                            words: current.words.filter(
                              (item) => item.word.toLowerCase() !== word.word.toLowerCase()
                            ),
                          }
                        : current
                    )
                  }
                >
                  <Text style={styles.removeWordButtonText}>Remove</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>

          <View style={styles.previewActions}>
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={() => {
                setPendingImport(null);
                setProgress('');
                setProgressPercent(0);
              }}
              disabled={isProcessing}
            >
              <Text style={styles.secondaryButtonText}>Back</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.button,
                styles.previewSaveButton,
                (isProcessing || pendingImport.words.length === 0) && styles.buttonDisabled,
              ]}
              onPress={handleConfirmImport}
              disabled={isProcessing || pendingImport.words.length === 0}
            >
              <Text style={styles.buttonText}>{isProcessing ? 'Saving...' : 'Save vocabulary'}</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    );
  }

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
                ? `${activeProvider.label} · ${settings.aiStyle} style`
                : providerCapability.supported
                  ? 'Add an API key before importing your first song.'
                  : providerCapability.reason}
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
          style={[styles.button, (isProcessing || !isAiReady) && styles.buttonDisabled]}
          onPress={handleProcess}
          disabled={isProcessing || !isAiReady}
        >
          <Text style={styles.buttonText}>
            {isProcessing
              ? 'Processing...'
              : isAiReady
                ? 'Create vocabulary set'
                : 'Set up AI to continue'}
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
  previewSection: {
    marginBottom: 22,
  },
  previewLabel: {
    marginBottom: 10,
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  previewTranslation: {
    minHeight: 180,
    lineHeight: 22,
  },
  previewLyrics: {
    padding: 14,
    borderRadius: 12,
    color: COLORS.textSecondary,
    backgroundColor: COLORS.surface,
    fontSize: 14,
    lineHeight: 22,
  },
  previewWord: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  previewWordCopy: {
    flex: 1,
    paddingRight: 12,
  },
  previewWordTitle: {
    marginBottom: 4,
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '700',
  },
  previewWordMeaning: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  removeWordButton: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceLight,
  },
  removeWordButtonText: {
    color: COLORS.warning,
    fontSize: 12,
    fontWeight: '700',
  },
  previewActions: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    marginBottom: 32,
  },
  secondaryButton: {
    flex: 1,
    alignItems: 'center',
    padding: 18,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  secondaryButtonText: {
    color: COLORS.textSecondary,
    fontSize: 16,
    fontWeight: '600',
  },
  previewSaveButton: {
    flex: 2,
    marginTop: 0,
  },
});
