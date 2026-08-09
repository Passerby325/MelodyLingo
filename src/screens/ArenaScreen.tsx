import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { COLORS } from '../constants';
import { isSourceForAnySong } from '../domain/library';
import {
  advancePracticeProgress,
  createPracticeProgress,
  evaluateExactWordAnswer,
  getPracticeAvailability,
  recordPracticeOutcome,
} from '../domain/practice';
import { useAppStore } from '../store';
import { Word, Source, Song, WrongAnswer } from '../types';
import { evaluateAnswer, AnswerEvaluation } from '../services/gemini';

interface ArenaScreenProps {
  navigation: any;
}

type ChallengeMode = '4choice' | 'fill';
type ArenaStep = 'settings' | 'songSelect' | 'challenge';

interface Challenge {
  word: Word;
  sentence: string;
  sentenceEn: string;
  sentenceEnWithBlank: string;
  sentenceOriginal: string;
  correctAnswer: string;
  options: string[];
  selectedAnswer?: string;
  songTitle: string;
  replaceWord: string;
}

export const ArenaScreen: React.FC<ArenaScreenProps> = ({ navigation }) => {
  const {
    words,
    sources,
    songs,
    settings,
    addWrongAnswer,
    removeWrongAnswer,
    recordPracticeResult,
  } = useAppStore();
  
  const [arenaStep, setArenaStep] = useState<ArenaStep>('settings');
  const [searchQuery, setSearchQuery] = useState('');
  const [mode, setMode] = useState<'single' | 'all' | 'mixed'>('all');
  const [selectedSong, setSelectedSong] = useState<Song | null>(null);
  const [selectedSongs, setSelectedSongs] = useState<Song[]>([]);
  const [wordCount, setWordCount] = useState(5);
  const [customWordCount, setCustomWordCount] = useState('');
  const [challengeMode, setChallengeMode] = useState<ChallengeMode>('fill');
  
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [practiceProgress, setPracticeProgress] = useState(() => createPracticeProgress(0));
  const currentIndex = practiceProgress.currentIndex;
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [userInput, setUserInput] = useState('');
  const [hintLevel, setHintLevel] = useState(0);
  const score = practiceProgress.correctAnswers;
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evaluationResult, setEvaluationResult] = useState<AnswerEvaluation | null>(null);

  const persistGradedAttempt = async (
    wordId: string,
    isCorrect: boolean,
    wrongAnswer?: WrongAnswer
  ) => {
    if (!wrongAnswer) {
      await recordPracticeResult(wordId, isCorrect);
      return;
    }

    await addWrongAnswer(wrongAnswer);
    try {
      await recordPracticeResult(wordId, isCorrect);
    } catch (error) {
      await removeWrongAnswer(wrongAnswer.id);
      throw error;
    }
  };

  const sortedSongs = useMemo(() => {
    return [...songs].sort((a, b) => b.createdAt - a.createdAt);
  }, [songs]);

  const availableSongs = useMemo(() => {
    let filtered = sortedSongs;
    if (searchQuery) {
      filtered = filtered.filter(s => 
        s.title.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    return filtered;
  }, [sortedSongs, searchQuery]);

  const availableWords = useMemo(() => {
    let filtered = words.filter(w => !w.isMastered);
    if (mode === 'single' && selectedSong) {
      const songSources = sources.filter((source) =>
        isSourceForAnySong(source, [selectedSong], songs)
      );
      const wordIds = [...new Set(songSources.map(s => s.wordId))];
      filtered = filtered.filter(w => wordIds.includes(w.id));
    } else if (mode === 'mixed' && selectedSongs.length > 0) {
      const songSources = sources.filter((source) =>
        isSourceForAnySong(source, selectedSongs, songs)
      );
      const wordIds = [...new Set(songSources.map(s => s.wordId))];
      filtered = filtered.filter(w => wordIds.includes(w.id));
    }
    return filtered;
  }, [mode, selectedSong, selectedSongs, words, sources, songs]);

  const goToSongSelect = () => {
    if (mode === 'all') {
      startChallenge();
    } else {
      setArenaStep('songSelect');
    }
  };

  const startChallenge = () => {
    const availability = getPracticeAvailability(challengeMode, availableWords.length);
    if (!availability.canStart) {
      Alert.alert(
        'Not enough words',
        `Need at least ${availability.minimumWords} ${availability.minimumWords === 1 ? 'word' : 'words'} to start`
      );
      return;
    }

    const count = customWordCount ? parseInt(customWordCount, 10) : wordCount;
    const shuffled = [...availableWords].sort(() => Math.random() - 0.5);
    const selectedWords = shuffled.slice(0, Math.min(count, shuffled.length));
    
    const newChallenges: Challenge[] = selectedWords.map(word => {
      const wordSources = sources.filter((source) => {
        if (source.wordId !== word.id) return false;
        if (mode === 'single' && selectedSong) {
          return isSourceForAnySong(source, [selectedSong], songs);
        }
        if (mode === 'mixed') {
          return isSourceForAnySong(source, selectedSongs, songs);
        }
        return true;
      });
      const source = wordSources[Math.floor(Math.random() * wordSources.length)];
      
      const otherWords = words.filter(w => w.id !== word.id);
      const shuffledOthers = [...otherWords].sort(() => Math.random() - 0.5).slice(0, 3);
      
      const options = [word, ...shuffledOthers].map(w => w.word).sort(() => Math.random() - 0.5);
      
      const sentenceRaw = source?.lyricSentence || word.example || '';
      const sentenceEnRaw = source?.lyricSentenceEn || word.example || '';
      
      const replaceWordStr = source?.replaceWord || word.meaning || word.word;
      const regex = new RegExp(replaceWordStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      const sentenceWithBlank = sentenceRaw.replace(regex, '____');
      
      const wordRegex = new RegExp(word.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      const sentenceEnWithBlank = sentenceEnRaw.replace(wordRegex, '____');
      
      return {
        word,
        sentence: sentenceWithBlank,
        sentenceEn: sentenceEnWithBlank,
        sentenceEnWithBlank: sentenceEnWithBlank,
        sentenceOriginal: sentenceRaw,
        correctAnswer: word.word,
        options,
        songTitle: source?.songTitle || '',
        replaceWord: replaceWordStr,
      };
    });

    setChallenges(newChallenges);
    setPracticeProgress(createPracticeProgress(newChallenges.length));
    setHintLevel(0);
    setSelectedAnswer(null);
    setUserInput('');
    setArenaStep('challenge');
  };

  const handleSubmit = async () => {
    if (
      challengeMode === 'fill' &&
      userInput.trim() &&
      !isEvaluating &&
      !practiceProgress.isAnswered
    ) {
      const currentChallenge = challenges[currentIndex];
      setIsEvaluating(true);
      
      try {
        const result: AnswerEvaluation = evaluateExactWordAnswer(
          userInput,
          currentChallenge.correctAnswer
        ) ?? await evaluateAnswer(
            userInput.trim(),
            currentChallenge.correctAnswer,
            currentChallenge.sentence,
            currentChallenge.sentenceEn,
            currentChallenge.word.meaning,
            settings
          );

        if (result.error) {
          Alert.alert('Practice unavailable', result.error);
          setPracticeProgress((progress) => recordPracticeOutcome(progress, 'system_error'));
          return;
        }
        
        const isCorrect = result.isCorrect || result.score >= 70;
        await persistGradedAttempt(
          currentChallenge.word.id,
          isCorrect,
          isCorrect ? undefined : {
            id: Date.now().toString() + Math.random(),
            wordId: currentChallenge.word.id,
            word: currentChallenge.word.word,
            meaning: currentChallenge.word.meaning,
            userAnswer: userInput.trim(),
            correctAnswer: currentChallenge.correctAnswer,
            sentence: currentChallenge.sentence,
            sentenceEn: currentChallenge.sentenceEn,
            score: result.score,
            feedback: result.feedback,
            songTitle: currentChallenge.songTitle,
            createdAt: Date.now(),
            errorType: 'fill',
          }
        );

        setEvaluationResult(result);
        setSelectedAnswer(isCorrect ? 'correct' : 'wrong');
        setPracticeProgress((progress) =>
          recordPracticeOutcome(progress, isCorrect ? 'correct' : 'wrong')
        );
      } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        Alert.alert('Practice unavailable', errorMessage);
        setPracticeProgress((progress) => recordPracticeOutcome(progress, 'system_error'));
      } finally {
        setIsEvaluating(false);
      }
    }
  };

  const handleSelectOption = async (answer: string) => {
    if (isEvaluating || practiceProgress.isAnswered) return;

    const currentChallenge = challenges[currentIndex];
    const isCorrect = answer === currentChallenge.word.word;

    setIsEvaluating(true);
    try {
      await persistGradedAttempt(
        currentChallenge.word.id,
        isCorrect,
        isCorrect ? undefined : {
          id: Date.now().toString() + Math.random(),
          wordId: currentChallenge.word.id,
          word: currentChallenge.word.word,
          meaning: currentChallenge.word.meaning,
          userAnswer: answer,
          correctAnswer: currentChallenge.correctAnswer,
          sentence: currentChallenge.sentence,
          sentenceEn: currentChallenge.sentenceEn,
          score: 0,
          feedback: 'Wrong answer selected',
          songTitle: currentChallenge.songTitle,
          createdAt: Date.now(),
          errorType: '4choice',
        }
      );

      setChallenges(prev => {
        const updated = [...prev];
        updated[currentIndex] = { ...updated[currentIndex], selectedAnswer: answer };
        return updated;
      });
      setSelectedAnswer(isCorrect ? 'correct' : 'wrong');
      setPracticeProgress((progress) =>
        recordPracticeOutcome(progress, isCorrect ? 'correct' : 'wrong')
      );
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      Alert.alert('Practice unavailable', errorMessage);
      setPracticeProgress((progress) => recordPracticeOutcome(progress, 'system_error'));
    } finally {
      setIsEvaluating(false);
    }
  };

  const nextChallenge = () => {
    const next = advancePracticeProgress(practiceProgress);
    if (!next.completed) {
      setPracticeProgress(next.progress);
      setSelectedAnswer(null);
      setUserInput('');
      setHintLevel(0);
      setEvaluationResult(null);
    } else {
      Alert.alert(
        'Challenge Complete!',
        `You got ${practiceProgress.correctAnswers}/${challenges.length} correct!`,
        [{ text: 'OK', onPress: () => setArenaStep('settings') }]
      );
    }
  };

  const showHint = () => {
    if (hintLevel >= 2) return;
    setHintLevel(hintLevel + 1);
  };

  const getHint = () => {
    if (!challenges[currentIndex]) return '';
    const word = challenges[currentIndex].word;
    switch (hintLevel) {
      case 0:
        return '';
      case 1:
        return challenges[currentIndex].replaceWord;
      case 2:
        return word.word.charAt(0).toUpperCase() + '...';
      default:
        return '';
    }
  };

  const getFullHint = () => {
    if (hintLevel >= 2 && challenges[currentIndex]) {
      return challenges[currentIndex].sentence;
    }
    return '';
  };

  if (arenaStep === 'settings') {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.titleRow}>
          <View>
            <Text style={styles.title}>Practice</Text>
            <Text style={styles.subtitle}>Build a focused session from your saved words.</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Question type</Text>
          <View style={styles.modeRow}>
            <TouchableOpacity
              style={[styles.modeButton, challengeMode === '4choice' && styles.modeButtonActive]}
              onPress={() => setChallengeMode('4choice')}
            >
              <Text style={[styles.modeButtonText, challengeMode === '4choice' && styles.modeButtonTextActive]}>
                MCQ
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeButton, challengeMode === 'fill' && styles.modeButtonActive]}
              onPress={() => setChallengeMode('fill')}
            >
              <Text style={[styles.modeButtonText, challengeMode === 'fill' && styles.modeButtonTextActive]}>
                Fill in
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Questions · {customWordCount || wordCount}</Text>
          <View style={styles.countRow}>
            {[5, 10, 15, 20].map(count => (
              <TouchableOpacity
                key={count}
                style={[styles.countButton, wordCount === count && !customWordCount && styles.countButtonActive]}
                onPress={() => { setWordCount(count); setCustomWordCount(''); }}
              >
                <Text style={[styles.countButtonText, wordCount === count && !customWordCount && styles.countButtonTextActive]}>
                  {count}
                </Text>
              </TouchableOpacity>
            ))}
            <TextInput
              style={[styles.customCountInput, customWordCount && styles.customCountInputActive]}
              placeholder="Custom"
              placeholderTextColor={COLORS.textMuted}
              value={customWordCount}
              onChangeText={(text) => {
                const num = parseInt(text, 10);
                if (!isNaN(num) && num > 0) {
                  setCustomWordCount(text);
                  setWordCount(Math.min(num, availableWords.length));
                } else if (text === '') {
                  setCustomWordCount('');
                }
              }}
              keyboardType="number-pad"
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Choose words from</Text>
          <View style={styles.modeRow}>
            <TouchableOpacity
              style={[styles.modeButton, mode === 'single' && styles.modeButtonActive]}
              onPress={() => setMode('single')}
            >
              <Text style={[styles.modeButtonText, mode === 'single' && styles.modeButtonTextActive]}>
                Single Song
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeButton, mode === 'all' && styles.modeButtonActive]}
              onPress={() => { setMode('all'); setSelectedSong(null); }}
            >
              <Text style={[styles.modeButtonText, mode === 'all' && styles.modeButtonTextActive]}>
                All Songs
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.modeButton, mode === 'mixed' && styles.modeButtonActive]}
              onPress={() => { setMode('mixed'); setSelectedSong(null); }}
            >
              <Text style={[styles.modeButtonText, mode === 'mixed' && styles.modeButtonTextActive]}>
                Mixed Songs
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.infoText}>
            Available: {availableWords.length} words
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.nextButton,
            !getPracticeAvailability(challengeMode, availableWords.length).canStart && styles.nextButtonDisabled,
          ]}
          onPress={goToSongSelect}
          disabled={!getPracticeAvailability(challengeMode, availableWords.length).canStart}
        >
          <Text style={styles.nextButtonText}>{mode === 'single' ? 'Next →' : 'Start →'}</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  if (arenaStep === 'songSelect') {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => setArenaStep('settings')}>
            <Text style={styles.backText}>← Back</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.title}>{mode === 'mixed' ? 'Select Songs' : 'Select Song'}</Text>
        <Text style={styles.subtitle}>
          {mode === 'mixed' ? 'Choose songs to mix (select multiple)' : 'Choose a song to practice'}
        </Text>

        {mode === 'single' && (
          <View style={styles.section}>
            <TextInput
              style={styles.searchInput}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search by song title..."
              placeholderTextColor={COLORS.textMuted}
            />
          </View>
        )}

        {mode === 'mixed' && (
          <View style={styles.infoRow}>
            <Text style={styles.infoText}>
              Selected: {selectedSongs.length} songs | Available: {availableWords.length} words
            </Text>
          </View>
        )}

        <View style={styles.songGrid}>
          {availableSongs.map(song => {
            const songSources = sources.filter((source) =>
              isSourceForAnySong(source, [song], songs)
            );
            const wordCount = [...new Set(songSources.map(s => s.wordId))].length;
            const isSelected = mode === 'mixed' ? selectedSongs.some(s => s.id === song.id) : selectedSong?.id === song.id;
            
            return (
              <TouchableOpacity
                key={song.id}
                style={[styles.songCard, isSelected && styles.songCardSelected]}
                onPress={() => {
                  if (mode === 'single') {
                    setSelectedSong(song);
                  } else if (mode === 'mixed') {
                    if (selectedSongs.some(s => s.id === song.id)) {
                      setSelectedSongs(selectedSongs.filter(s => s.id !== song.id));
                    } else {
                      setSelectedSongs([...selectedSongs, song]);
                    }
                  }
                }}
              >
                {mode === 'mixed' && (
                  <Text style={styles.songCardCheck}>{isSelected ? '☑️' : '⬜'}</Text>
                )}
                <Text style={styles.songCardTitle}>{song.title}</Text>
                <Text style={styles.songCardCount}>{wordCount} words</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {availableSongs.length === 0 && (
          <Text style={styles.emptyText}>No songs found</Text>
        )}

        <TouchableOpacity
          style={[
            styles.startButton,
            ((mode === 'single' && !selectedSong) ||
              (mode === 'mixed' && selectedSongs.length === 0)) &&
              styles.startButtonDisabled,
          ]}
          onPress={() => {
            if (mode === 'single' && !selectedSong) {
              Alert.alert('Please select a song first');
              return;
            }
            if (mode === 'mixed' && selectedSongs.length === 0) {
              Alert.alert('Please select at least one song');
              return;
            }
            startChallenge();
          }}
        >
          <Text style={styles.startButtonText}>🚀 Start Challenge</Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  const currentChallenge = challenges[currentIndex];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => setArenaStep('settings')}>
          <Text style={styles.exitText}>Exit</Text>
        </TouchableOpacity>
        <Text style={styles.progress}>
          {currentIndex + 1} / {challenges.length}
        </Text>
        <Text style={styles.score}>Score: {score}</Text>
      </View>

      <ScrollView style={styles.challengeScrollView} contentContainerStyle={styles.challengeScrollContent}>
        <View style={styles.songSourceContainer}>
          <Text style={styles.songSourceText}>🎵 {currentChallenge.songTitle}</Text>
        </View>
        <View style={styles.challengeContainer}>
          <Text style={styles.sentenceText}>
            "{currentChallenge.sentence}"
          </Text>
          
          {currentChallenge.sentenceEn && (
            <Text style={styles.sentenceEnText}>
              "{currentChallenge.sentenceEn}"
            </Text>
          )}
        </View>

      {challengeMode === '4choice' ? (
        <View style={styles.optionsContainer}>
          {currentChallenge.options.map((option, index) => {
            const isCorrect = option === currentChallenge.word.word;
            const isSelected = selectedAnswer !== null && option === currentChallenge.selectedAnswer;
            const showAsCorrect = selectedAnswer !== null && isCorrect;
            
            return (
              <TouchableOpacity
                key={index}
                style={[
                  styles.optionButton,
                  isSelected && selectedAnswer === 'wrong' && styles.optionWrong,
                  showAsCorrect && styles.optionCorrect,
                ]}
                onPress={() => {
                  if (!selectedAnswer) void handleSelectOption(option);
                }}
                disabled={!!selectedAnswer || isEvaluating}
              >
                <Text style={styles.optionText}>{option}</Text>
                {showAsCorrect && <Text style={styles.correctBadge}>✓</Text>}
                {isSelected && selectedAnswer === 'wrong' && <Text style={styles.wrongBadge}>✗</Text>}
              </TouchableOpacity>
            );
          })}
          {selectedAnswer === 'wrong' && (
            <View style={styles.correctAnswerContainer}>
              <Text style={styles.correctAnswerText}>
                Correct answer: {currentChallenge.correctAnswer}
              </Text>
              <Text style={styles.correctAnswerText}>
                正确答案: {currentChallenge.correctAnswer}
              </Text>
              <Text style={styles.fullHintText}>
                原文: {currentChallenge.sentenceOriginal}
              </Text>
            </View>
          )}
          {selectedAnswer === 'correct' && (
            <View style={styles.correctAnswerContainer}>
              <Text style={[styles.correctAnswerText, { color: COLORS.success }]}>
                Correct! ✓
              </Text>
              <Text style={styles.correctAnswerText}>
                正确答案: {currentChallenge.correctAnswer}
              </Text>
              <Text style={styles.fullHintText}>
                原文: {currentChallenge.sentenceOriginal}
              </Text>
            </View>
          )}
        </View>
      ) : (
        <View style={styles.fillContainer}>
          <Text style={styles.fillLabel}>Fill in the blank (AI evaluated):</Text>
          
          {!selectedAnswer && (
            <>
              <TextInput
                style={styles.fillInput}
                value={userInput}
                onChangeText={setUserInput}
                placeholder="Type your answer..."
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!isEvaluating}
              />
              <TouchableOpacity 
                style={[styles.submitButton, isEvaluating && styles.submitButtonDisabled]} 
                onPress={handleSubmit}
                disabled={isEvaluating || !userInput.trim()}
              >
                <Text style={styles.submitButtonText}>
                  {isEvaluating ? '⏳ AI Evaluating...' : 'Submit'}
                </Text>
              </TouchableOpacity>
            </>
          )}
          
          {selectedAnswer && evaluationResult && (
            <>
              <View style={[styles.evaluationResult, selectedAnswer === 'correct' ? styles.fillCorrect : styles.fillWrong]}>
                <Text style={styles.evaluationScore}>Score: {evaluationResult.score}/100</Text>
                <Text style={styles.evaluationFeedback}>{evaluationResult.feedback}</Text>
              </View>
              <Text style={styles.correctAnswerText}>
                正确答案: {currentChallenge.correctAnswer}
              </Text>
              <Text style={styles.fullHintText}>
                原文: {currentChallenge.sentenceOriginal}
              </Text>
            </>
          )}
        </View>
      )}

      {hintLevel > 0 && (
        <View style={styles.hintContainer}>
          <Text style={styles.hintText}>{getHint()}</Text>
          {hintLevel >= 2 && (
            <Text style={styles.fullHintText}>"{getFullHint()}"</Text>
          )}
        </View>
      )}

      <View style={styles.hintActions}>
        {hintLevel < 2 && !selectedAnswer && (
          <TouchableOpacity style={styles.hintButton} onPress={showHint}>
            <Text style={styles.hintButtonText}>
              💡 {hintLevel === 0 ? 'Hint 1' : hintLevel === 1 ? 'Hint 2' : 'Hint 3'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.actionRow}>
        {selectedAnswer ? (
          <TouchableOpacity style={styles.nextButtonLarge} onPress={nextChallenge}>
            <Text style={styles.nextButtonLargeText}>
              {currentIndex < challenges.length - 1 ? 'Next →' : 'Finish'}
            </Text>
          </TouchableOpacity>
        ) : (
          <View />
        )}
      </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 20,
    paddingTop: 60,
  },
  headerRow: {
    marginBottom: 16,
  },
  backText: {
    color: COLORS.primary,
    fontSize: 16,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 8,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  headerButtons: {
    flexDirection: 'row',
    gap: 8,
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
  subtitle: {
    fontSize: 16,
    color: COLORS.textSecondary,
    marginBottom: 30,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 12,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 12,
  },
  modeButton: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.border,
  },
  modeButtonActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary + '20',
  },
  modeButtonText: {
    color: COLORS.textSecondary,
    fontSize: 16,
    fontWeight: '600',
  },
  modeButtonTextActive: {
    color: COLORS.primary,
  },
  countRow: {
    flexDirection: 'row',
    gap: 12,
  },
  countButton: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
  },
  countButtonActive: {
    backgroundColor: COLORS.primary,
  },
  countButtonText: {
    color: COLORS.textSecondary,
    fontSize: 16,
    fontWeight: '600',
  },
  countButtonTextActive: {
    color: COLORS.text,
  },
  customCountInput: {
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    padding: 10,
    fontSize: 14,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
    width: 70,
    textAlign: 'center',
  },
  customCountInputActive: {
    borderColor: COLORS.primary,
  },
  searchInput: {
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    color: COLORS.text,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  infoRow: {
    marginBottom: 20,
  },
  infoText: {
    color: COLORS.textMuted,
    fontSize: 14,
    textAlign: 'center',
  },
  nextButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    padding: 18,
    alignItems: 'center',
  },
  nextButtonDisabled: {
    opacity: 0.5,
  },
  nextButtonText: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '600',
  },
  songGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  songCard: {
    width: '47%',
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    padding: 14,
  },
  songCardSelected: {
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  songCardCheck: {
    fontSize: 18,
    marginBottom: 4,
  },
  songCardTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  songCardCount: {
    color: COLORS.textMuted,
    fontSize: 12,
  },
  emptyText: {
    color: COLORS.textMuted,
    textAlign: 'center',
    marginVertical: 20,
  },
  startButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    padding: 18,
    alignItems: 'center',
    marginTop: 20,
  },
  startButtonDisabled: {
    opacity: 0.5,
  },
  startButtonText: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: 60,
  },
  exitText: {
    color: COLORS.error,
    fontSize: 16,
  },
  progress: {
    fontSize: 18,
    color: COLORS.textSecondary,
  },
  score: {
    fontSize: 18,
    color: COLORS.primary,
    fontWeight: '600',
  },
  challengeScrollView: {
    flex: 1,
  },
  challengeScrollContent: {
    flexGrow: 1,
    paddingBottom: 20,
  },
  songSourceContainer: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 10,
  },
  songSourceText: {
    fontSize: 14,
    color: COLORS.secondary,
    textAlign: 'center',
  },
  challengeContainer: {
    backgroundColor: COLORS.surface,
    margin: 20,
    marginTop: 0,
    borderRadius: 16,
    padding: 20,
  },
  sentenceText: {
    fontSize: 20,
    color: COLORS.text,
    textAlign: 'center',
    fontStyle: 'italic',
    lineHeight: 30,
  },
  sentenceEnText: {
    fontSize: 14,
    color: COLORS.secondary,
    textAlign: 'center',
    marginTop: 10,
    fontStyle: 'italic',
  },
  optionsContainer: {
    padding: 20,
    paddingTop: 0,
    gap: 12,
  },
  optionButton: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 16,
    borderWidth: 2,
    borderColor: COLORS.border,
  },
  optionCorrect: {
    backgroundColor: COLORS.success + '30',
    borderColor: COLORS.success,
  },
  optionWrong: {
    backgroundColor: COLORS.error + '30',
    borderColor: COLORS.error,
  },
  optionText: {
    fontSize: 16,
    color: COLORS.text,
    textAlign: 'center',
  },
  correctBadge: {
    position: 'absolute',
    right: 12,
    color: COLORS.success,
    fontSize: 16,
    fontWeight: 'bold',
  },
  wrongBadge: {
    position: 'absolute',
    right: 12,
    color: COLORS.error,
    fontSize: 16,
    fontWeight: 'bold',
  },
  correctAnswerContainer: {
    backgroundColor: COLORS.success + '20',
    padding: 12,
    borderRadius: 8,
    marginTop: 12,
    alignItems: 'center',
  },
  correctAnswerText: {
    color: COLORS.success,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  fillContainer: {
    padding: 20,
    paddingTop: 0,
  },
  fillInput: {
    backgroundColor: COLORS.surface,
    borderRadius: 10,
    padding: 14,
    fontSize: 18,
    color: COLORS.text,
    borderWidth: 2,
    borderColor: COLORS.border,
    textAlign: 'center',
    marginBottom: 12,
  },
  fillLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 12,
    textAlign: 'center',
  },
  submitButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
    marginTop: 16,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '600',
  },
  fillResult: {
    fontSize: 18,
    textAlign: 'center',
    marginTop: 16,
    fontWeight: '600',
  },
  fillCorrect: {
    color: '#fff',
    backgroundColor: COLORS.success,
    padding: 16,
    borderRadius: 12,
  },
  fillWrong: {
    color: '#fff',
    backgroundColor: COLORS.error,
    padding: 16,
    borderRadius: 12,
  },
  evaluationResult: {
    padding: 16,
    borderRadius: 12,
    marginTop: 8,
  },
  evaluationScore: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
  },
  evaluationFeedback: {
    fontSize: 14,
    textAlign: 'center',
  },
  hintContainer: {
    padding: 20,
    paddingTop: 0,
    alignItems: 'center',
  },
  hintText: {
    fontSize: 18,
    color: COLORS.warning,
    fontWeight: '600',
    marginBottom: 8,
  },
  fullHintText: {
    fontSize: 14,
    color: COLORS.textMuted,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  hintActions: {
    alignItems: 'center',
    paddingBottom: 10,
  },
  hintButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  hintButtonText: {
    color: COLORS.warning,
    fontSize: 16,
  },
  actionRow: {
    padding: 20,
  },
  nextButtonLarge: {
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
  },
  nextButtonLargeText: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '600',
  },
});
