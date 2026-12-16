import React, { useState } from 'react';
import { Platform, View } from 'react-native';
import { ChevronDown, ChevronUp, RotateCcw, Trash2 } from '../ui/icons';
import { Props } from '../navigation/types';
import { getAIProviderCapability, resolveAIProvider } from '../domain/aiProvider';
import { latest } from '../domain/catalog';
import { modes, reviewQuestions } from '../domain/session';
import { C } from '../constants';
import { useAppStore } from '../store';
import { WrongAnswer } from '../types';
import { Btn, Choices, Empty, IconBtn, Panel, Pill, s, T, Tap, Tick, useFeedback } from '../ui/kit';
import { Page } from '../ui/Page';

export function Review({ navigation: nav }: Props<'Review'>) {
  const data = useAppStore();
  const [editing, manage] = useState(false);
  const [filter, change] = useState('全部');
  const [selected, set] = useState<string[]>([]);
  const [expanded, expand] = useState('');
  const { confirm, toast } = useFeedback();
  const items = latest(data.wrongAnswers).filter(
    (m) => filter === '全部' || modes.find((x) => x.key === m.errorType)?.name === filter,
  );
  const checked = items.filter((m) => selected.includes(m.id));
  const start = (mistakes: WrongAnswer[]) => {
    const ai =
      !!resolveAIProvider(data.settings).apiKey &&
      getAIProviderCapability(data.settings.apiProvider, Platform.OS).supported;
    const questions = reviewQuestions(mistakes, data.words);
    if (!ai && questions.some((q) => q.mode === 'translate' && !q.en)) {
      toast('部分旧版翻译题缺少参考句，请配置 AI 或只选其他题。');
      return;
    }
    nav.push('Session', { questions, ai, fresh: false });
  };
  function remove(m?: WrongAnswer) {
    confirm({
      title: m ? '移除这道错题？' : '清空所有错题？',
      message: '单词和历史答题进度会保留。',
      label: m ? '移除' : '清空全部',
      action: async () => {
        if (m) await data.removeWrongAnswer(m.id);
        else await data.clearWrongAnswers();
        set([]);
      },
    });
  }
  return (
    <Page
      title="错题本"
      active="Review"
      narrow
      right={
        data.wrongAnswers.length ? (
          <Btn
            label={editing ? '完成' : '管理'}
            kind="soft"
            small
            onPress={() => {
              set([]);
              manage(!editing);
            }}
          />
        ) : undefined
      }
    >
      {data.wrongAnswers.length ? (
        <View style={s.group}>
          <Choices
            value={filter}
            items={['全部', ...modes.map((x) => x.name)]}
            set={(v) => {
              set([]);
              change(v);
            }}
          />
          {!!items.length && (
            <>
              {editing && (
                <View style={s.between}>
                  <Tap
                    accessibilityLabel="全选错题"
                    style={[s.row, { minHeight: 44 }]}
                    onPress={() => set(checked.length === items.length ? [] : items.map((i) => i.id))}
                  >
                    <Tick value={checked.length === items.length} />
                    <T style={s.bold}>全选</T>
                  </Tap>
                  <Btn label="清空全部" icon={Trash2} kind="danger" small onPress={() => remove()} />
                </View>
              )}
              <Btn
                label={checked.length ? '重练选中 · ' + checked.length : '全部重练 · ' + items.length}
                icon={RotateCcw}
                onPress={() => start(checked.length ? checked : items)}
              />
              <T style={s.muted}>选择题和填空题会用拼写重练，答对后自动移出错题本。</T>
            </>
          )}
          {!items.length && <Empty title="这类题已清空" hint="切换题型查看其他错题。" />}
          {items.map((m) => {
            const open = expanded === m.id;
            return (
              <Panel key={m.id}>
                <View style={s.row}>
                  {editing && (
                    <Tap
                      accessibilityLabel={'选择 ' + m.word}
                      hitSlop={8}
                      onPress={() =>
                        set(
                          selected.includes(m.id)
                            ? selected.filter((i) => i !== m.id)
                            : [...selected, m.id],
                        )
                      }
                    >
                      <Tick value={selected.includes(m.id)} />
                    </Tap>
                  )}
                  <Tap
                    style={[s.flex, s.row]}
                    onPress={() => expand(open ? '' : m.id)}
                    accessibilityLabel={'查看 ' + m.word}
                  >
                    <View style={[s.flex, { gap: 5 }]}>
                      <View style={s.wrap}>
                        <T style={s.heading}>{m.word}</T>
                        <Pill
                          bg={C.peach}
                          text={modes.find((x) => x.key === m.errorType)?.name || '练习'}
                        />
                      </View>
                      <T style={s.muted}>
                        {m.songTitle} · {new Date(m.createdAt).toLocaleDateString('zh-CN')}
                      </T>
                    </View>
                    {open ? (
                      <ChevronUp size={18} color={C.ink} />
                    ) : (
                      <ChevronDown size={18} color={C.ink} />
                    )}
                  </Tap>
                </View>
                <T style={{ lineHeight: 24 }}>{m.sentence}</T>
                {open && (
                  <>
                    <View style={s.line} />
                    <T style={{ color: C.red }}>你的答案 · {m.userAnswer}</T>
                    <T style={{ color: C.green }}>参考答案 · {m.correctAnswer}</T>
                    <T style={s.muted}>
                      {m.score} / 100 · {m.feedback}
                    </T>
                    <View style={s.between}>
                      <Btn label="重练此题" small icon={RotateCcw} onPress={() => start([m])} />
                      <IconBtn label="移除错题" color={C.red} icon={Trash2} onPress={() => remove(m)} />
                    </View>
                  </>
                )}
              </Panel>
            );
          })}
        </View>
      ) : (
        <Empty
          title="还没有错题"
          hint="答错的题会自动收在这里，方便集中复习。"
          action={<Btn label="去练习" onPress={() => nav.push('Practice')} />}
        />
      )}
    </Page>
  );
}
