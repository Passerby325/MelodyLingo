import React, { useState } from 'react';
import { Platform, View } from 'react-native';
import {
  Check,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  X,
  Zap,
  SlidersHorizontal,
  ListChecks,
  HardDrive,
  Sparkles,
  CalendarDays,
} from '../ui/icons';
import { Fold } from '../ui/Fold';
import { Backup } from '../ui/Backup';
import { Props } from '../navigation/types';
import { useAppStore } from '../store';
import { C } from '../constants';
import { getAIProviderLabel, resolveAIProvider } from '../domain/aiProvider';
import { ApiProvider, AIStyle, GEMINI_MODELS, NVIDIA_MODELS, OPENCODE_MODELS } from '../types';
import { testAIConnection } from '../services/aiClient';
import { Btn, Chip, Field, IconBtn, Notice, Panel, s, T, Tap, useFeedback } from '../ui/kit';
import { Page } from '../ui/Page';

const models = { gemini: GEMINI_MODELS, nvidia: NVIDIA_MODELS, opencode: OPENCODE_MODELS };
const styles: Record<AIStyle, string> = {
  lyric: '歌词',
  poetic: '诗意',
  academic: '学术',
  casual: '口语',
};
const web = Platform.OS === 'web';
export function SettingsScreen({ navigation: nav, route }: Props<'Settings'>) {
  const data = useAppStore();
  const [draft, set] = useState({
    ...data.settings,
    apiProvider: web ? ('gemini' as const) : data.settings.apiProvider,
  });
  const provider = resolveAIProvider(draft);
  const [visible, show] = useState(false);
  const [pending, setPending] = useState('');
  const [error, fail] = useState('');
  const [word, type] = useState('');
  const { toast, confirm } = useFeedback();
  const [goal, setGoal] = useState(String(draft.dailyGoal || 10));
  const providers: ApiProvider[] = web ? ['gemini'] : ['gemini', 'nvidia', 'opencode'];
  const save = async (test: boolean) => {
    if (pending) return;
    if (!provider.model.trim()) return fail('请在 AI 翻译与评分中填写模型名称。');
    if (!test && (!/^\d+$/.test(goal) || +goal < 1 || +goal > 999))
      return fail('每日目标请填写 1 到 999 的整数。');
    setPending(test ? 'test' : 'save');
    fail('');
    try {
      if (test) {
        const result = await testAIConnection(draft);
        if (result.error) fail(result.error);
        else toast('连接成功 · ' + provider.label);
      } else {
        await data.updateSettings({ ...draft, dailyGoal: +goal });
        toast('设置已保存');
        if (nav.canGoBack()) nav.goBack();
      }
    } catch {
      fail('设置未能保存，请检查设备的安全存储是否可用。');
    } finally {
      setPending('');
    }
  };
  const add = async () => {
    if (!word.trim()) return;
    if (data.blacklist.some((b) => b.word === word.trim().toLowerCase()))
      return toast('已经排除这个词。');
    try {
      await data.addToBlacklist(word);
      type('');
    } catch {
      toast('保存失败');
    }
  };
  const clear = () =>
    confirm({
      title: '清除学习数据？',
      message: '本机曲库、单词、错题和学习记录将全部清除。AI 设置和排除词会保留。此操作无法撤销。',
      label: '确认清除',
      action: async () => {
        await data.clearAllData();
        nav.reset({ index: 0, routes: [{ name: 'Home' }] });
        toast('学习数据已清除');
      },
    });
  return (
    <Page
      active="Settings"
      title="设置"
      narrow
      back={() => (nav.canGoBack() ? nav.goBack() : nav.replace('Home'))}
    >
      <Panel>
        <Fold icon={CalendarDays} title="每日目标" subtitle={'每天 ' + (goal || 0) + ' 题'}>
          <Field
            label="每日目标（题）"
            value={goal}
            onChangeText={(value) => {
              setGoal(value);
              fail('');
            }}
            keyboardType="number-pad"
            maxLength={3}
          />
        </Fold>
        <View style={s.line} />
        <Fold
          icon={Sparkles}
          title="AI 翻译与评分"
          subtitle={provider.apiKey ? provider.label + ' · 已配置' : '未配置 · 离线学习无需密钥'}
          initial={!!route.params?.ai}
        >
          {data.settingsError && (
            <Notice bad text="旧设置未能读取。请检查安全存储并重新打开应用，避免覆盖原密钥。" />
          )}
          <View style={s.wrap}>
            {providers.map((id) => (
              <Chip
                key={id}
                active={id === provider.id}
                label={getAIProviderLabel(id)}
                onPress={() => {
                  fail('');
                  show(false);
                  set({ ...draft, apiProvider: id });
                }}
              />
            ))}
          </View>
          <T style={s.muted}>
            {web
              ? '网页版支持 Gemini。密钥只在当前页面使用，刷新后需要重新输入。'
              : '密钥保存在设备安全存储中。留空并保存可移除当前服务的密钥。'}
          </T>
          <View style={[s.row, { alignItems: 'flex-end' }]}>
            <Field
              label="API 密钥"
              value={provider.apiKey}
              placeholder="输入密钥（可选）"
              secureTextEntry={!visible}
              autoComplete="off"
              autoCorrect={false}
              boxStyle={s.flex}
              onChangeText={(v) => set({ ...draft, [provider.id + 'ApiKey']: v.trim() })}
            />
            <IconBtn
              label={visible ? '隐藏密钥' : '查看密钥'}
              icon={visible ? EyeOff : Eye}
              onPress={() => show(!visible)}
            />
          </View>
          <Fold
            title="模型与翻译风格"
            subtitle={provider.model + ' · ' + styles[draft.aiStyle]}
            icon={SlidersHorizontal}
          >
            <T style={s.bold}>模型</T>
            <View style={s.wrap}>
              {models[provider.id].map((model) => (
                <Chip
                  key={model}
                  active={provider.model === model}
                  label={model}
                  onPress={() => set({ ...draft, [provider.id + 'Model']: model })}
                />
              ))}
            </View>
            <Field
              value={provider.model}
              autoCorrect={false}
              onChangeText={(v) => set({ ...draft, [provider.id + 'Model']: v.trim() })}
              placeholder="自定义模型名称"
              accessibilityLabel="模型名称"
            />
            <T style={s.bold}>翻译风格</T>
            <View style={s.wrap}>
              {(Object.keys(styles) as AIStyle[]).map((k) => (
                <Chip
                  key={k}
                  label={styles[k]}
                  active={k === draft.aiStyle}
                  onPress={() => set({ ...draft, aiStyle: k })}
                />
              ))}
            </View>
          </Fold>
          <T style={s.muted}>连接测试会向当前服务发送简短请求，可能消耗额度。示例与手动导入无需密钥。</T>
          <Btn
            label="测试连接"
            icon={Zap}
            kind="soft"
            busy={pending === 'test'}
            disabled={!!pending || !provider.apiKey}
            onPress={() => save(true)}
          />
        </Fold>
        <Notice bad text={error} />
        <Btn
          label="保存设置"
          icon={Check}
          busy={pending === 'save'}
          disabled={!!pending || data.settingsError}
          onPress={() => save(false)}
        />
      </Panel>
      <Panel>
        <Fold title="排除词" icon={ListChecks} subtitle={data.blacklist.length + ' 词 · 导入时跳过'}>
          <T style={s.muted}>
            从今后的 AI 提取和示例导入中跳过这些词。更改立即生效，不影响已保存的单词。
          </T>
          <View style={s.row}>
            <Field
              placeholder="输入要跳过的英文词"
              boxStyle={s.flex}
              value={word}
              onChangeText={type}
              onSubmitEditing={add}
            />
            <Btn label="添加" icon={Plus} onPress={add} disabled={!word.trim()} />
          </View>
          {!!data.blacklist.length && (
            <View style={s.wrap}>
              {data.blacklist.map((b) => (
                <Tap
                  key={b.id}
                  style={[
                    s.row,
                    { backgroundColor: C.light, padding: 10, borderRadius: 9, maxWidth: '100%' },
                  ]}
                  accessibilityLabel={'取消排除 ' + b.word}
                  onPress={() => data.removeFromBlacklist(b.id).catch(() => toast('保存失败'))}
                >
                  <T style={{ flexShrink: 1 }}>{b.word}</T>
                  <X color={C.ink} size={16} />
                </Tap>
              ))}
            </View>
          )}
        </Fold>
        <View style={s.line} />
        <Fold
          title="本机数据"
          icon={HardDrive}
          subtitle={data.songs.length + ' 首歌曲 · ' + data.words.length + ' 个单词'}
        >
          <T style={s.muted}>MelodyLingo 2.0.0 · 曲库、学习进度和错题仅保存在本机。</T>
          <Backup />
          <View style={s.line} />
          <Btn label="清除学习数据" kind="danger" icon={Trash2} onPress={clear} />
        </Fold>
      </Panel>
    </Page>
  );
}
