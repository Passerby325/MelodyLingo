import React, { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { usePreventRemove } from '@react-navigation/native';
import { Check, Plus, Settings, Sparkles, X } from '../ui/icons';
import { C, art } from '../constants';
import { Props } from '../navigation/types';
import { getAIProviderCapability, resolveAIProvider } from '../domain/aiProvider';
import {
  collectVocabulary,
  createImportedSong,
  partitionVocabularyByTranslation,
} from '../domain/importPipeline';
import { bindWord, lines, manualWord } from '../domain/draft';
import { blankLyric, lyricSpan } from '../domain/arena';
import { translateLyrics, extractVocabularyFromTranslation } from '../services/gemini';
import { uid, useAppStore } from '../store';
import { ExtractedVocabulary } from '../types';
import {
  Btn,
  Choices,
  Field,
  IconBtn,
  useLayout,
  Link,
  Notice,
  Panel,
  Pill,
  s,
  Section,
  T,
  useFeedback,
} from '../ui/kit';
import { Page } from '../ui/Page';

export function ImportScreen({ navigation: nav }: Props<'Import'>) {
  const { settings, blacklist, importSongVocabulary, songs } = useAppStore();
  const provider = resolveAIProvider(settings);
  const ready = !!provider.apiKey && getAIProviderCapability(provider.id, Platform.OS).supported;
  const [mode, setMode] = useState(ready ? 'AI 提取' : '手动导入');
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [zh, original] = useState('');
  const [en, translate] = useState('');
  const [review, step] = useState(false);
  const [words, setWords] = useState<ExtractedVocabulary[]>([]);
  const [word, type] = useState('');
  const [meaning, define] = useState('');
  const [level, setLevel] = useState('B2');
  const [editing, edit] = useState('');
  const [busy, setBusy] = useState('');
  const [error, fail] = useState('');
  const [entryError, warn] = useState('');
  const [savedId, setSavedId] = useState('');
  const { toast, confirm } = useFeedback();
  const { compact } = useLayout();
  const scroll = useRef<ScrollView>(null);
  const token = useRef(0);
  const manual = mode === '手动导入';
  const originalCount = lines(zh).length;
  const translatedCount = lines(en).length;
  const editField = (change: (next: string) => void) => (next: string) => {
    change(next);
    if (error) fail('');
    if (entryError) warn('');
  };
  useEffect(
    () => () => {
      token.current++;
    },
    [],
  );
  function move(toReview: boolean) {
    step(toReview);
    fail('');
    warn('');
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  function cancel() {
    token.current++;
    setBusy('');
    fail('');
  }
  const dirty = !!(title.trim() || artist.trim() || zh.trim() || en.trim() || words.length);
  usePreventRemove(!savedId && (dirty || review || !!busy), ({ data }) => {
    if (busy === '保存中…') return;
    if (data.action.type === 'GO_BACK' || data.action.type === 'POP') {
      if (busy) {
        cancel();
        return;
      }
      if (review) {
        move(false);
        return;
      }
    }
    confirm({
      title: '放弃这次导入？',
      message: '离开后将丢失未保存的歌词和单词。',
      label: '放弃导入',
      action: () => {
        cancel();
        nav.dispatch(data.action);
      },
    });
  });
  useEffect(() => {
    if (savedId) nav.replace('Song', { id: savedId });
  }, [savedId, nav]);
  const excluded = blacklist.map((b) => b.word.toLowerCase());
  async function process() {
    if (busy) return;
    if (!title.trim() || !zh.trim()) return fail('请填写歌名和中文歌词。');
    if (manual) {
      if (!en.trim()) return fail('请填写英文译文。');
      if (translatedCount !== originalCount) return fail('手动导入时请把中文和英文逐行对应，空行不计。');
      move(true);
      return;
    }
    if (!ready) return fail('请先配置 AI，或使用手动导入。');
    const id = ++token.current;
    fail('');
    setBusy('正在翻译完整歌词…');
    try {
      const translation = await translateLyrics(zh.trim(), settings.aiStyle, settings);
      if (id !== token.current) return;
      if (translation.error) return fail(translation.error);
      translate(translation.text);
      const collection = await collectVocabulary(
        (skip) =>
          id === token.current
            ? extractVocabularyFromTranslation(zh, translation.text, title, skip, settings)
            : Promise.resolve({ words: [] }),
        excluded,
        {
          onRequest: (n, max) => {
            if (id === token.current) setBusy('正在提取单词 · ' + n + ' / ' + max);
          },
        },
      );
      if (id !== token.current) return;
      setWords(collection.words);
      move(true);
      if (collection.error) fail(collection.error + ' 译文已保留，可手动添加单词。');
      else if (!collection.words.length) fail('没有找到符合条件的单词，可在下方手动添加。');
    } catch {
      if (id === token.current) fail('导入未完成，请检查网络后重试。');
    } finally {
      if (id === token.current) setBusy('');
    }
  }
  const part = partitionVocabularyByTranslation(words, en);
  function add() {
    const value = word.trim().toLowerCase();
    if (!value || !meaning.trim()) return warn('请输入英文单词和中文释义。');
    if (!/[a-z]/i.test(value)) return warn('请输入英文单词或短语。');
    if (words.some((w) => w.word.toLowerCase() === value)) return warn('这个词已经在列表中。');
    const item = manualWord(value, meaning, level, zh, en);
    if (!item) return warn('请按译文中出现的完整词形填写。');
    setWords([...words, item]);
    type('');
    define('');
    warn('');
    fail('');
  }
  async function save() {
    if (busy) return;
    if (!words.length) return warn('请至少添加一个要学的词。');
    if (word.trim() || meaning.trim()) return warn('还有未添加的内容，请先添加或清空输入框。');
    if (part.invalidWords.length) return warn('请修正译文或移除不匹配的单词。');
    const final = words.map((w) => bindWord(w, zh, en)).filter((w): w is ExtractedVocabulary => !!w);
    if (!final.length || final.length !== words.length) return warn('单词需要出现在同一行英文译文中。');
    const song = createImportedSong(
      { title, artist, lyrics: zh.trim(), translatedLyrics: en.trim() },
      { id: uid(), createdAt: Date.now() },
    );
    song.cover = (songs.length + 1) % art.covers.length;
    setBusy('保存中…');
    try {
      await importSongVocabulary(song, final);
      toast('歌曲已保存 · ' + final.length + ' 个词');
      setSavedId(song.id);
    } catch {
      warn('保存失败，请检查可用空间。草稿已保留。');
      setBusy('');
    }
  }

  return (
    <Page
      title={review ? '审核歌词与单词' : '导入歌曲'}
      active="Library"
      back={() => nav.goBack()}
      narrow
      scrollRef={scroll}
      right={<Pill bg={C.cream} text={review ? '2 / 2' : '1 / 2'} />}
    >
      {review ? (
        <View style={{ gap: 18 }}>
          <Section title={title.trim()} />
          <Notice text={error} bad />
          <Panel>
            <T style={s.bold}>中文原文</T>
            <T selectable style={{ lineHeight: 26 }}>
              {zh.trim()}
            </T>
            <Field
              label="英文译文"
              multiline
              value={en}
              editable={!busy}
              onChangeText={(v) => {
                translate(v);
                warn('');
              }}
            />
            {lines(en).length !== lines(zh).length && (
              <Notice text="译文与原文行数不同，保存后将分段展示。" />
            )}
          </Panel>
          <Panel>
            <Section title={'学习单词 · ' + words.length} />
            {!!part.invalidWords.length && (
              <Notice
                bad
                text={
                  '译文中找不到 ' +
                  part.invalidWords.map((w) => w.word).join('、') +
                  '，请修改译文或移除这些词。'
                }
              />
            )}
            {words.map((w, i) => {
              const draft = bindWord(w, zh, en);
              const line = draft?.sentence || '';
              const span = lyricSpan(line, w.replaceWord, w.meaning);
              const adjusting = editing === w.word;
              return (
                <View key={w.word} style={{ borderBottomWidth: 1, borderColor: C.line, paddingBottom: 12, gap: 6 }}>
                  <View style={s.row}>
                    <View style={[s.flex, { gap: 6 }]}>
                      <View style={s.wrap}>
                        <T style={[s.heading, part.invalidWords.includes(w) && { color: C.red }]}>
                          {w.word}
                        </T>
                        <Pill text={w.level} bg={C.lilac} />
                      </View>
                      <T>{w.meaning}</T>
                      <T style={s.muted}>{draft?.sentenceEn || '译文已变更'}</T>
                    </View>
                    <IconBtn
                      label={'移除 ' + w.word}
                      icon={X}
                      onPress={() => {
                        setWords(words.filter((_, j) => j !== i));
                        warn('');
                      }}
                    />
                  </View>
                  {!!line && (
                    <>
                      <View style={s.between}>
                        <T style={s.flex}>{span ? blankLyric(line, span) : line}</T>
                        <Link text={adjusting ? '收起' : '调整挖空'} onPress={() => edit(adjusting ? '' : w.word)} />
                      </View>
                      {adjusting && (
                        <Field
                          label={'中文原词 · ' + w.word}
                          placeholder="填入歌词里的原字词"
                          value={w.replaceWord}
                          editable={!busy}
                          onChangeText={(v) => setWords(words.map((item, j) => i === j ? { ...item, replaceWord: v } : item))}
                        />
                      )}
                      {!span && <T style={s.muted}>未匹配到原词，可保存到单词本，但擂台会跳过此词。</T>}
                    </>
                  )}
                </View>
              );
            })}
            <T style={s.bold}>手动加词</T>
            <View style={compact ? s.group : s.row}>
              <Field
                value={word}
                onChangeText={editField(type)}
                placeholder="译文中的英文单词"
                boxStyle={!compact && s.flex}
              />
              <Field
                value={meaning}
                onChangeText={editField(define)}
                placeholder="中文释义"
                boxStyle={!compact && s.flex}
              />
            </View>
            <View style={s.wrap}>
              <Choices value={level} set={setLevel} items={['A1', 'A2', 'B1', 'B2', 'C1', 'C2']} />
              <Btn label="添加单词" icon={Plus} small kind="paper" onPress={add} />
            </View>
            <Notice text={entryError} bad />
            <Btn label="保存到曲库" icon={Check} onPress={save} busy={!!busy} />
          </Panel>
        </View>
      ) : (
        <>
          {!busy && (
            <Choices
              items={['手动导入', 'AI 提取']}
              value={mode}
              set={(v) => {
                setMode(v);
                fail('');
              }}
            />
          )}
          <Panel>
            <View style={compact ? s.group : s.row}>
              <Field
                label="歌名"
                placeholder="输入歌曲名称"
                value={title}
                editable={!busy}
                onChangeText={editField(setTitle)}
                boxStyle={!compact && s.flex}
              />
              <Field
                label="歌手"
                placeholder="选填"
                value={artist}
                editable={!busy}
                onChangeText={setArtist}
                boxStyle={!compact && s.flex}
              />
            </View>
            <Field
              label="中文歌词"
              multiline
              value={zh}
              onChangeText={editField(original)}
              placeholder="粘贴歌词，每句一行"
              editable={!busy}
              style={{ minHeight: 190 }}
            />
            {manual ? (
              <>
                <Field
                  label="英文译文"
                  multiline
                  value={en}
                  onChangeText={editField(translate)}
                  placeholder="每行对应一句中文歌词"
                />
                {(originalCount > 0 || translatedCount > 0) && (
                  <T style={[s.muted, originalCount === translatedCount && { color: C.green }]}>
                    中文 {originalCount} 行 · 英文 {translatedCount} 行 ·{' '}
                    {originalCount === translatedCount ? '行数一致' : '每行对应一句，空行不计'}
                  </T>
                )}
              </>
            ) : (
              <View style={s.group}>
                <T style={s.muted}>
                  {ready
                    ? '将把歌名、歌词和排除词发送至 ' +
                      provider.label +
                      '，先翻译全文，再提取 B2 及以上词汇。'
                    : 'AI 提取需要配置密钥。也可选择手动导入，数据保留在本机。'}
                </T>
                {!busy && ready && (
                  <Link
                    text="更换模型或翻译风格"
                    icon={Settings}
                    onPress={() => nav.push('Settings', { ai: true })}
                  />
                )}
              </View>
            )}
            <Notice text={error} bad />
            {!manual && !ready ? (
              <Btn
                label="设置 AI 翻译"
                icon={Settings}
                onPress={() => nav.push('Settings', { ai: true })}
              />
            ) : (
              <Btn
                label={busy || (manual ? '下一步，添加单词' : '翻译并提取单词')}
                icon={manual ? Plus : Sparkles}
                onPress={process}
                busy={!!busy}
              />
            )}
            {!!busy && <Btn kind="paper" label="取消处理" onPress={cancel} />}
          </Panel>
          {!busy && (
            <View style={s.wrap}>
              <Link text="从精选曲目开始" onPress={() => nav.push('Library', { tab: '精选曲目' })} />
              <Link text="导入记录" onPress={() => nav.push('Library', { tab: '我的曲库' })} />
            </View>
          )}
        </>
      )}
    </Page>
  );
}
