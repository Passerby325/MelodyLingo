import React, { useEffect, useRef, useState } from 'react';
import { Image, ScrollView, View } from 'react-native';
import { usePreventRemove } from '@react-navigation/native';
import { ArrowRight, Check, Lightbulb, ListChecks, ListRestart, RotateCcw, X } from '../ui/icons';
import { Fold } from '../ui/Fold';
import { WordInLine } from '../ui/WordInLine';
import { art, C } from '../constants';
import { useAppStore, uid } from '../store';
import { Props } from '../navigation/types';
import {
  Grade,
  grade,
  generate,
  masked,
  mistakeFrom,
  modes,
  Question,
  shuffle,
} from '../domain/session';
import {
  createPracticeProgress,
  recordPracticeOutcome,
  advancePracticeProgress,
} from '../domain/practice';
import { Btn, Field, useLayout, Notice, Panel, Pill, s, Say, T, Tap, useFeedback } from '../ui/kit';
import { Page } from '../ui/Page';
import { arenaText } from '../domain/arena';

export function Session({ navigation: nav, route }: Props<'Session'>) {
  const { questions, ai, fresh } = route.params;
  const { settings, submitAttempt } = useAppStore();
  const [progress, update] = useState(() => createPracticeProgress(questions.length));
  const [done, finish] = useState(false);
  const [value, setValue] = useState('');
  const [result, setResult] = useState<Grade>();
  const [hint, reveal] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, fail] = useState('');
  const [generated, setGenerated] = useState<Question>();
  const [attempt, retry] = useState(0);
  const [original, useOriginal] = useState(false);
  const [failed, setFailed] = useState<Question[]>([]);
  const guard = useRef(false);
  const scroll = useRef<ScrollView>(null);
  const { compact } = useLayout();
  const { confirm } = useFeedback();
  const { currentIndex: i, correctAnswers: score, totalQuestions: total } = progress;
  const base = questions[i],
    q = generated || base;
  const translation = q.mode === 'translate',
    choice = q.mode === '4choice';
  const awaiting = fresh && !original && !generated;
  const options = q.options;
  const type = modes.find((m) => m.key === q.mode)!;
  useEffect(() => {
    if (!fresh || original || done) return;
    let visible = true;
    generate(base, settings)
      .then((item) => {
        if (visible) setGenerated(item);
      })
      .catch((e) => {
        if (visible) fail(e.message || '生成失败，请重试。');
      });
    return () => {
      visible = false;
    };
  }, [base, attempt, original, fresh, settings, done]);

  usePreventRemove(!done, ({ data }) => {
    if (pending) return;
    confirm({
      title: '结束本轮练习？',
      message: '已提交的答案和进度会保留。',
      label: '结束练习',
      action: () => nav.dispatch(data.action),
    });
  });
  async function submit(input: string, local = false) {
    if (!input.trim() || guard.current || result || awaiting) return;
    guard.current = true;
    setValue(input);
    setPending(true);
    fail('');
    try {
      let evaluation: Grade;
      try {
        evaluation = await grade(q, input.trim(), ai && !local ? settings : undefined);
      } catch (e) {
        fail(e instanceof Error ? e.message : '评分失败，请重试。');
        return;
      }
      const time = Date.now();
      const mistake =
        evaluation.correct || q.reviewId
          ? undefined
          : mistakeFrom(q, input.trim(), evaluation, uid(), time);
      try {
        await submitAttempt({
          wordId: q.word.id,
          songId: q.songId,
          correct: evaluation.correct,
          reviewId: q.reviewId,
          mistake,
          time,
        });
      } catch {
        fail('进度未能保存，请检查存储空间后重试。');
        return;
      }
      if (!evaluation.correct)
        setFailed((prev) => [
          ...prev,
          {
            ...q,
            mode: translation ? 'translate' : 'fill',
            en: translation ? evaluation.reference : q.en,
            reviewId: q.reviewId || mistake?.id,
          },
        ]);
      setResult(evaluation);
      update((p) => recordPracticeOutcome(p, evaluation.correct ? 'correct' : 'wrong'));
      requestAnimationFrame(() => {
        if (choice) scroll.current?.scrollTo({ y: 0, animated: false });
        else scroll.current?.scrollToEnd({ animated: true });
      });
    } finally {
      guard.current = false;
      setPending(false);
    }
  }
  function next() {
    if (!result || pending) return;
    const advance = advancePracticeProgress(progress);
    scroll.current?.scrollTo({ y: 0, animated: false });
    if (advance.completed) {
      finish(true);
      return;
    }
    update(advance.progress);
    setValue('');
    setResult(undefined);
    fail('');
    reveal(0);
    setGenerated(undefined);
    useOriginal(false);
  }
  const home = () => nav.reset({ index: 0, routes: [{ name: 'Home' }] });
  if (done)
    return (
      <Page title="本轮小结" focus narrow>
        <Panel style={[s.center, { gap: 18, paddingVertical: 30 }]}>
          <Image source={art.cat} style={{ width: 94, height: 94 }} />
          <T style={s.title}>{score === total ? '全部答对！' : '练习完成'}</T>
          <T style={[s.mono, { fontSize: 44 }]}>
            {score} / {total}
          </T>
          <T>
            正确率 {Math.round((100 * score) / total)}% · {failed.length} 题待复习
          </T>
          {!!failed.length && (
            <Btn
              label="再练本轮错题"
              icon={ListRestart}
              onPress={() => nav.replace('Session', { questions: failed, ai, fresh: false })}
            />
          )}
          {base.lyric && !base.reviewId && (
            <T style={s.muted}>去练习室复习本轮单词，也可以选择 AI 新句。</T>
          )}
          <View style={s.wrap}>
            {!base.reviewId && (
              <Btn
                label="再练一轮"
                kind="paper"
                icon={RotateCcw}
                onPress={() => nav.replace('Session', { questions: shuffle(questions), ai, fresh })}
              />
            )}
            {base.lyric && !base.reviewId && (
              <Btn
                label="去练习室"
                kind="paper"
                onPress={() => nav.replace('Practice', { ids: questions.map((q) => q.word.id) })}
              />
            )}
            <Btn label="回到首页" kind={failed.length ? 'paper' : 'main'} onPress={home} />
          </View>
        </Panel>
        {!!failed.length && (
          <Panel>
            <T style={s.heading}>本轮错题</T>
            {failed.map((item, index) => (
              <View key={index} style={{ gap: 4 }}>
                <T style={s.bold}>
                  {item.word.word} · {item.word.meaning}
                </T>
                <T style={s.muted}>{item.en}</T>
              </View>
            ))}
          </Panel>
        )}
      </Page>
    );
  return (
    <Page
      title={q.reviewId ? '错题重练' : q.lyric ? '原词擂台' : type.name}
      focus
      narrow
      back={() => nav.goBack()}
      scrollRef={scroll}
      right={<Pill text={'答对 ' + score + ' 题'} bg={C.mint} />}
    >
      <View style={s.row}>
        <View
          style={[
            s.flex,
            {
              overflow: 'hidden',
              height: 14,
              backgroundColor: C.white,
              borderColor: C.ink,
              borderRadius: 7,
              borderWidth: 1.5,
            },
          ]}
        >
          <View
            style={{
              height: '100%',
              backgroundColor: C.yellow,
              width: `${((i + (result ? 1 : 0)) / total) * 100}%`,
            }}
          />
        </View>
        <T style={s.mono}>
          {i + 1} / {total}
        </T>
      </View>
      {awaiting ? (
        <Panel>
          <T style={s.heading}>{error ? '出题未完成' : '正在生成新例句…'}</T>
          <Notice bad text={error} />
          {!!error && (
            <Btn
              label="重试出题"
              onPress={() => {
                fail('');
                retry((a) => a + 1);
              }}
            />
          )}
          {!!base.en && (
            <Btn
              label="改用保存的例句"
              kind="paper"
              onPress={() => {
                fail('');
                useOriginal(true);
              }}
            />
          )}
        </Panel>
      ) : (
        <>
          <Panel style={{ gap: 18 }}>
            <View style={s.between}>
              <T style={[s.muted, s.flex]} numberOfLines={1}>
                {q.lyric && !result ? arenaText(q.title, q.lyric.span, q.word.word) : q.title}
              </T>
              <Pill text={type.name} bg={C.lilac} />
            </View>
            {q.lyric ? (
              <View style={{ gap: 8 }}>
                {!!q.lyric.before && <T numberOfLines={1} style={s.muted}>{q.lyric.before}</T>}
                <T style={{ fontSize: compact ? 22 : 28, fontWeight: '800', lineHeight: compact ? 33 : 41 }}>
                  {result ? q.zh : arenaText(q.zh, q.lyric.span, q.word.word)}
                </T>
                {!!q.lyric.after && <T numberOfLines={1} style={s.muted}>{q.lyric.after}</T>}
                <View style={s.line} />
                <T style={{ fontSize: compact ? 17 : 21, lineHeight: compact ? 25 : 31 }}>
                  {result ? (
                    <WordInLine word={q.word.word} line={q.en} />
                  ) : (
                    masked(q.en, q.word.word)
                  )}
                </T>
              </View>
            ) : (
              <>
                <T style={{ fontSize: compact ? 21 : 26, fontWeight: '800', lineHeight: compact ? 32 : 39 }}>
                  {translation ? (
                    q.zh
                  ) : result ? (
                    <WordInLine word={q.word.word} line={q.en || q.word.word} />
                  ) : (
                    masked(q.en, q.word.word)
                  )}
                </T>
                <T style={{ color: C.muted, fontSize: 16, lineHeight: 24 }}>
                  {translation
                    ? result
                      ? '你的译文 · ' + value
                      : ai
                        ? '将上句译为英文。'
                        : '按参考译文默写，忽略标点和大小写。'
                    : q.zh}
                </T>
              </>
            )}
            {choice
              ? !result &&
                options.map((option, index) => {
                  return (
                    <Tap
                      key={index}
                      accessibilityLabel={option}
                      disabled={pending}
                      onPress={() => submit(option)}
                      style={[
                        s.row,
                        {
                          borderColor: C.ink,
                          borderWidth: 1.5,
                          borderRadius: 13,
                          minHeight: 54,
                          paddingHorizontal: 13,
                          backgroundColor: C.white,
                        },
                      ]}
                    >
                      <Pill text={'ABCD'[index]} bg={C.light} />
                      <T style={[s.flex, { fontSize: 17, fontWeight: '700' }]}>{option}</T>
                    </Tap>
                  );
                })
              : !result && (
                  <Field
                    value={value}
                    onChangeText={setValue}
                    editable={!pending}
                    autoCorrect={false}
                    multiline={translation}
                    onSubmitEditing={() => {
                      if (!translation) submit(value);
                    }}
                    style={{ minHeight: translation ? 96 : 51 }}
                    placeholder={translation ? '输入英文译文' : '输入缺失的英文单词'}
                  />
                )}
            {!result && (
              <View style={s.group}>
                {hint > 0 && (
                  <T style={{ lineHeight: 23 }}>
                    {q.lyric ? '中文原词 · ' + q.lyric.span : '词义 · ' + q.word.meaning}
                    {hint > 1 ? '\n首字母 · ' + q.word.word[0].toUpperCase() : ''}
                    {hint > 2 ? '\n' + (q.en || q.word.word) : ''}
                  </T>
                )}
                <View style={s.between}>
                  <Btn
                    small
                    kind="soft"
                    label={['提示', '看首字母', '看完整提示', '已显示提示'][hint]}
                    icon={Lightbulb}
                    disabled={hint >= 3 || pending}
                    onPress={() => reveal((n) => Math.min(n + 1, 3))}
                  />
                  {!choice && (
                    <Btn
                      label="提交答案"
                      onPress={() => submit(value)}
                      busy={pending}
                      disabled={!value.trim()}
                    />
                  )}
                </View>
              </View>
            )}
            <Notice bad text={error} />
            {!!error && ai && !!q.en && !choice && (
              <Btn label="按参考答案核对" kind="paper" onPress={() => submit(value, true)} />
            )}
          </Panel>
          {result && (
            <Panel style={{ backgroundColor: result.correct ? C.mint : C.blush }}>
              <View style={s.between}>
                <T
                  accessibilityLiveRegion="polite"
                  style={[s.heading, { flexShrink: 1, color: result.correct ? C.green : C.red }]}
                >
                  {result.correct ? (q.reviewId ? '答对了，已移出错题本' : '答对了！') : '再记一次'}
                </T>
                <T style={s.mono}>{result.score}/100</T>
              </View>
              {!result.correct && !translation && <T>你的答案 · {value}</T>}
              <View style={s.row}>
                <T selectable style={[s.flex, { fontSize: 17, fontWeight: '700', lineHeight: 27 }]}>
                  参考答案 · {result.reference}
                </T>
                <Say text={result.reference} />
              </View>
              <T style={{ lineHeight: 23 }}>{result.feedback}</T>
              <Btn label={i === total - 1 ? '查看结果' : '下一题'} icon={ArrowRight} onPress={next} />
            </Panel>
          )}
          {result && choice && (
            <Fold title="回看选项" icon={ListChecks}>
              {options.map((option, index) => {
                const correct = option === q.word.word;
                const wrong = !correct && option === value;
                return (
                  <View
                    key={index}
                    style={[
                      s.row,
                      {
                        minHeight: 42,
                        paddingHorizontal: 12,
                        borderRadius: 10,
                        backgroundColor: correct ? C.mint : wrong ? C.blush : C.white,
                      },
                    ]}
                  >
                    <Pill text={'ABCD'[index]} />
                    <T style={[s.flex, s.bold]}>{option}</T>
                    {correct ? <Check color={C.green} /> : wrong ? <X color={C.red} /> : null}
                  </View>
                );
              })}
            </Fold>
          )}
        </>
      )}
    </Page>
  );
}
