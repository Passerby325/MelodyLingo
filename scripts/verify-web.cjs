// Optional offline smoke tests for the exported app. All AI responses are simulated.
// Each flow gets a fresh ephemeral storage context, with no network access.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url'),
  path = require('node:path'),
  assert = require('node:assert/strict');
async function run(browser, flow) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    offline: true,
    acceptDownloads: true,
  });
  const bad = [],
    requests = [];
  page.on('request', (req) => {
    if (req.url().startsWith('http')) requests.push(req.url().split('?')[0]);
  });
  page.on('pageerror', (err) => bad.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') bad.push(msg.text().slice(0, 180));
  });
  page.setDefaultTimeout(14000);
  const by = (name, role = 'button') => page.getByRole(role, { name, exact: true });
  const tap = async (name, role) => by(name, role).click({ timeout: 14000 });
  const must = async (text) =>
    page.getByText(text, { exact: true }).filter({ visible: true }).first().waitFor({ timeout: 14000 });
  const tab = async (name) => tap(name, 'tab');
  const input = async (name, value) => by(name, 'textbox').fill(value, { timeout: 14000 });
  const capture = async (n) => page.screenshot({ path: 'dist/verification/' + n + '.png' });
  const show = async () => page.locator('body').innerText();
  const resize = async (width, height) => page.setViewportSize({ width, height });
  try {
    await page.goto(pathToFileURL(path.resolve(process.argv[2] || 'dist/MelodyLingo.html')).href);
    await must('开始试学');

    switch (flow) {
      case 'study': {
        const sizes = [
          [320, 650],
          [360, 800],
          [390, 844],
          [430, 932],
          [768, 1024],
          [1024, 768],
          [1440, 950],
        ];
        for (const [width, height] of sizes) {
          await resize(width, height);
          await page.waitForTimeout(250);
          await capture('home-' + width);
          assert.equal(
            await page
              .locator('img')
              .evaluateAll((imgs) => imgs.some((el) => !el.complete || el.naturalWidth === 0)),
            false,
          );
          const overflow = await page.evaluate(() =>
            Array.from(document.querySelectorAll('[role=button],[role=tab]'))
              .filter((el) => el.getBoundingClientRect().right > innerWidth + 1)
              .map((e) => e.innerText),
          );
          assert.deepEqual(overflow, []);
          const bar = await page.getByRole('tab').first().boundingBox();
          assert.ok(
            bar && bar.y + bar.height <= height && (width >= 940 || bar.y > height - 100),
            'off screen at ' + width + ': ' + JSON.stringify(bar),
          );
        }
        await resize(390, 844);
        await tap('开始试学');
        await must('海岸');
        await capture('first');
        await tap('下一句');
        await must('微风');
        await tap('下一句');
        await must('地平线');
        await capture('last');
        await tap('加入曲库并练习');
        await must('1 / 3');
        await capture('mcq');
        const lines = {
          '列车沿着____向南开': ['coast', '海岸', 'The train heads south along the ____.'],
          '____翻开了我的书': ['breeze', '微风', 'A ____ turns the pages of my book.'],
          '____托起一轮橘色的太阳': ['horizon', '地平线', 'The ____ holds an orange sun.'],
        };
        let missed;
        for (let i = 1; i <= 3; i++) {
          await must(i + ' / 3');
          const body = await show();
          const prompt = Object.keys(lines).find((k) => body.includes(k));
          assert.ok(prompt, 'expect a Chinese lyric gap');
          const [word, chinese, english] = lines[prompt];
          await must(english);
          assert.equal(body.includes(prompt.replace('____', chinese)), false);
          assert.equal(await page.getByRole('button', { name: /^[a-z]+$/ }).count(), 4);
          if (i === 1) {
            missed = word;
            await page
              .getByRole('button', { name: /^[a-z]+$/ })
              .filter({ hasNotText: word })
              .first()
              .click();
            await must('再记一次');
            await must('回看选项');
            const next = await by('下一题').boundingBox();
            assert.ok(
              next && next.y >= 0 && next.y + next.height <= 844,
              'feedback action should fit on screen',
            );
            await capture('answer-feedback');
            await tap('回看选项');
            await must(word);
            await tap('回看选项');
          } else {
            await tap(word);
            await must('答对了！');
          }
          await must(prompt.replace('____', chinese));
          await tap(i === 3 ? '查看结果' : '下一题');
        }
        await must('2 / 3');
        await capture('end');
        await tap('回到首页');
        await page.reload();
        await must('继续练习');
        await capture('back');
        await tab('错题');
        await must('全部重练 · 1');
        await capture('mistake');
        await tap('全部重练 · 1');
        await input('输入缺失的英文单词', missed);
        await tap('提交答案');
        await must('答对了，已移出错题本');
        await tap('查看结果');
        await tap('回到首页');
        await tab('错题');
        await must('还没有错题');
        await tab('练习');
        await must('开始练习');
        await capture('custom');
        await tap('题量');
        await tap('自定');
        await input('输入正整数', '1');
        await tap('歌词填空');
        await tap('开始练习');
        await must('1 / 1');
        await tap('提示');
        await tap('看首字母');
        await tap('看完整提示');
        await capture('hint');
        await tap('返回');
        await tap('取消');
        await must('1 / 1');
        await tap('返回');
        await tap('结束练习');
        await must('开始练习');
        await tab('首页');
        await tap('继续练习');
        await must('1 / 5');
        await page.reload();
        await must('继续练习');
        await tap('设置');
        await capture('preferences');
        await tap('每日目标');
        await input('每日目标（题）', '15');
        await tap('保存设置');
        await must('继续练习');
        await tap('继续练习');
        await must('1 / 5');
        await page.reload();
        await tab('曲库');
        await tap('沿海列车');
        await capture('lyric');
        await tap('coast');
        await must('答题次数');
        await capture('entry');
        await tap('返回');
        await tap('返回');
        await tab('词本');
        await capture('bank');
        console.log(
          'PASS 7 viewports, first lesson, 3 questions, result, reload, mistake recovery, custom session, home quick start, hint, exit, preferences and detail',
        );
        console.log({ requests, bad });
        assert.equal(requests.length, 0);
        assert.equal(bad.length, 0);
        break;
      }
      case 'library': {
        const pick = async (name) =>
          page.getByRole('button', { name, exact: true }).filter({ visible: true }).last().click();
        const contains = async (s) =>
          page.getByText(s, { exact: false }).filter({ visible: true }).first().waitFor();
        const read = async () =>
          JSON.parse(await page.evaluate(() => localStorage.getItem('@melody_library')));
        const files = async (text) => {
          const p = page.waitForEvent('filechooser');
          await tap('恢复备份');
          await (
            await p
          ).setFiles({ name: 'test.json', mimeType: 'application/json', buffer: Buffer.from(text) });
        };
        const backupPanel = async () => {
          await tap('设置');
          await tap('本机数据');
        };
        await tap('设置');
        await tap('排除词');
        await input('输入要跳过的英文词', 'COAST');
        await tap('添加');
        await must('coast');
        await tap('返回');
        await tap('沿海列车');
        await tap('加入曲库');
        await must('练习这首歌');
        await tap('返回');
        await must('继续练习');
        assert.equal((await read()).library.words.length, 7);
        await tap('导入歌曲');
        await must('下一步，添加单词');
        await input('歌名', '小小星光');
        await input('歌手', '小满');
        await input('中文歌词', '星光落在我的掌心\n微风从海上吹来');
        await input('英文译文', 'Starlight falls into my palm.');
        await tap('下一步，添加单词');
        await contains('请把中文和英文逐行对应');
        await tap('返回');
        await must('放弃这次导入？');
        await tap('取消');
        await input('英文译文', 'Starlight falls into my palm.\nA breeze blows in from the sea.');
        await page.getByText('放弃这次导入？').waitFor({ state: 'hidden' });
        await must('中文 2 行 · 英文 2 行 · 行数一致');
        assert.equal((await show()).includes('请把中文和英文逐行对应'), false);
        await capture('new-song');
        await tap('下一步，添加单词');
        await must('审核歌词与单词');
        const add = async (word, meaning) => {
          await input('译文中的英文单词', word);
          await input('中文释义', meaning);
          await tap('添加单词');
        };
        await add('star', '星星');
        await must('请按译文中出现的完整词形填写。');
        await add('Starlight', '星光');
        await must('学习单词 · 1');
        await add('breeze', '海风');
        await must('学习单词 · 2');
        await contains('未匹配到原词');
        await by('调整挖空').last().click();
        await input('中文原词 · breeze', '微风');
        await must('____从海上吹来');
        await input('英文译文', 'Starlight falls into my palm.\nA wind blows in from the sea.');
        await contains('译文中找不到 breeze');
        await tap('保存到曲库');
        await contains('请修正译文');
        await input('英文译文', 'Starlight falls into my palm.\nA breeze blows in from the sea.');
        await tap('返回');
        await must('下一步，添加单词');
        await tap('下一步，添加单词');
        await must('学习单词 · 2');
        await tap('保存到曲库');
        await must('歌曲详情');
        await capture('song-check');
        let snap = await read();
        assert.equal(snap.library.words.length, 8);
        assert.equal(snap.library.sources.length, 9);
        assert.equal(snap.library.sources.at(-1).replaceWord, '微风');
        assert.equal(snap.library.sources.at(-1).lyricTranslated, '海风');
        assert.equal(snap.library.songs.length, 2);
        await tap('Starlight');
        await tap('标为已掌握');
        await must('重新学习');
        await tap('重新学习');
        await must('标为已掌握');
        await tap('返回');
        await tap('练习这首歌');
        await tap('中译英');
        await tap('开始练习');
        for (let i = 1; i <= 2; i++) {
          await must(i + ' / 2');
          const value = (await show()).includes('掌心')
            ? 'STARLIGHT falls into my palm'
            : 'a breeze blows in from the sea!';
          await input('输入英文译文', value);
          await tap('提交答案');
          await must('答对了！');
          await tap(i === 2 ? '查看结果' : '下一题');
        }
        await must('全部答对！');
        await tap('回到首页');
        await tab('曲库');
        await tap('混合多首歌练习');
        await pick('小小星光');
        await pick('沿海列车');
        await contains('混合 2 首歌');
        await capture('mixed');
        await tab('词本');
        await tap('调整排序');
        await tap('按歌曲');
        await input('搜索单词、释义或歌名', '小小星光');
        await contains('共 2 词');
        await tap('多选');
        await tap('全选当前列表');
        await tap('删除选中');
        await must('删除选中的单词？');
        await pick('取消');
        await tap('练习选中单词');
        await must('开始练习');
        await tap('返回');
        await must('练习选中单词');
        await by('取消').first().click();
        await tab('首页');
        await backupPanel();
        const dl = page.waitForEvent('download');
        await tap('导出备份');
        const backup = await (await dl).path();
        const raw = require('node:fs').readFileSync(backup, 'utf-8');
        const data = JSON.parse(raw);
        assert.equal(data.library.songs.length, 2);
        assert.equal(data.library.words.length, 8);
        assert(!raw.includes('ApiKey'));
        assert(!raw.includes('settings'));
        assert(!raw.includes('blacklist'));
        await files('{"x":1}');
        await contains('这份备份无效');
        assert.equal((await read()).library.songs.length, 2);
        await tap('清除学习数据');
        await tap('确认清除');
        await must('开始试学');
        assert.equal(await read(), null);
        await backupPanel();
        await files(raw);
        await must('恢复这份备份？');
        await tap('取消');
        assert.equal(await read(), null);
        await files(raw);
        await tap('确认恢复');
        await must('继续练习');
        await page.reload();
        await must('继续练习');
        assert.equal((await read()).library.words.length, 8);
        await tab('曲库');
        await pick('小小星光');
        await tap('删除歌曲');
        await must('删除这首歌？');
        await pick('删除歌曲');
        await must('曲库');
        const post = await read();
        assert.equal(post.library.songs.length, 1);
        assert.equal(post.library.words.length, 7);
        assert.equal(post.library.sources.length, 7);
        assert.ok(post.library.words.find((w) => w.word === 'breeze'));
        console.log(
          'PASS exclusion, manual import, form validation, back/cancel, context linking, shared words, local translation, mixed practice, batch selection, backups and deletion',
        );
        console.log({ requests, bad });
        assert.equal(requests.length, 0);
        assert.equal(bad.length, 0);
        break;
      }
      case 'ai': {
        const simulatedKey = 'TEST_KEY_FOR_LOCAL_INTERCEPTION';
        const calls = [];
        let failNext = false;
        await page.route('https://generativelanguage.googleapis.com/**', async (route) => {
          const r = route.request(),
            url = r.url(),
            h = await r.allHeaders(),
            body = r.postDataJSON();
          if (
            url.includes(simulatedKey) ||
            h['x-goog-api-key'] !== simulatedKey ||
            body.generationConfig.temperature !== undefined
          )
            bad.push('incorrect key handling or unexpected sampling field');
          const prompt = body.contents[0].parts[0].text;
          let answer;
          if (failNext) {
            failNext = false;
            answer = 'bad json';
            calls.push('retryable');
          } else if (prompt.includes('Reply with only OK')) {
            calls.push('connect');
            answer = 'OK';
          } else if (prompt.includes('Translate the following song lyrics')) {
            calls.push('translate');
            answer = 'The last notes linger.';
          } else if (prompt.includes('Approved English translation')) {
            calls.push('extract');
            answer = JSON.stringify([
              {
                word: 'linger',
                meaning: '停留',
                level: 'C1',
                sentence: '最后的音符久久停留',
                sentenceEn: 'The last notes linger.',
                example: 'The sounds linger.',
                exampleZh: '声音久久不散。',
                replaceWord: '停留',
              },
              {
                word: 'absent',
                meaning: '不在',
                level: 'C1',
                sentence: '最后的音符久久停留',
                sentenceEn: 'Absent.',
                example: 'She is absent.',
                exampleZh: '她缺席了。',
                replaceWord: '停留',
              },
            ]);
          } else if (prompt.includes('Create a practice sentence')) {
            calls.push('sentence');
            answer = JSON.stringify({
              sentence: 'The final sounds linger at sunset.',
              sentenceZh: '日落时，最后的声音久久不散。',
            });
          } else if (prompt.includes('vocabulary quiz evaluator')) {
            calls.push('grade');
            answer = JSON.stringify({ isCorrect: false, score: 82, feedback: '少写了一个字母。' });
          } else if (prompt.includes('Create a Chinese sentence translation')) {
            calls.push('chinese');
            answer = JSON.stringify({ sentenceZh: '回忆在这里停留。' });
          } else if (prompt.includes('Evaluate if the user')) {
            calls.push('evaluate');
            answer =
              'Score: 90/100\nYour answer: "Memories stay here."\nCorrect: "Memories linger here."\nReason: 含义正确。';
          } else {
            calls.push('unrecognized');
            answer = 'unrecognized';
          }
          await route.fulfill({
            status: 200,
            headers: { 'access-control-allow-origin': '*' },
            json: { candidates: [{ content: { parts: [{ text: answer }] } }] },
          });
        });
        await tap('导入歌曲');
        await tap('AI 提取');
        await input('歌名', '余音');
        await input('中文歌词', '最后的音符久久停留');
        await tap('设置 AI 翻译');
        await page.getByLabel('API 密钥', { exact: true }).fill(simulatedKey);
        await tap('测试连接');
        await must('连接成功 · Google Gemini');
        await tap('保存设置');
        await tap('翻译并提取单词');
        await must('学习单词 · 1');
        await must('linger');
        await capture('extracted');
        await tap('保存到曲库');
        await must('歌曲详情');
        await tap('原词擂台');
        await tap('开始挑战');
        await must('最后的音符久久____');
        await must('The last notes ____.');
        assert.equal(await page.getByRole('button', { name: /^[a-z]+$/ }).count(), 4);
        await capture('imported-arena');
        await tap('linger');
        await must('最后的音符久久停留');
        await must('答对了！');
        await tap('查看结果');
        await tap('去练习室');
        assert.deepEqual(calls, ['connect', 'translate', 'extract']);
        await tap('AI 新句');
        failNext = true;
        await tap('开始练习');
        await must('出题未完成');
        await tap('重试出题');
        await must('The final sounds ____ at sunset.');
        await input('输入缺失的英文单词', 'lingr');
        await tap('提交答案');
        await must('82/100');
        await tap('查看结果');
        await must('全部答对！');
        await tap('回到首页');
        await tap('原词擂台');
        await tap('歌词填空');
        await tap('拼写评分');
        await tap('AI 评分');
        await tap('开始挑战');
        await must('最后的音符久久____');
        await tap('提示');
        await must('中文原词 · 停留');
        await input('输入缺失的英文单词', 'lingr');
        await tap('提交答案');
        await must('82/100');
        await tap('查看结果');
        await tap('去练习室');
        await tap('四选一');
        await tap('AI 新句');
        await tap('开始练习');
        await must('The final sounds ____ at sunset.');
        assert.equal(await page.getByRole('button', { name: /^[a-z]+$/ }).count(), 4);
        await tap('linger');
        await must('答对了！');
        await tap('查看结果');
        await tap('回到首页');
        await tab('练习');
        await tap('中译英');
        await tap('出题与评分');
        await tap('AI 新句');
        await tap('开始练习');
        await must('回忆在这里停留。');
        await input('输入英文译文', 'Memories stay here.');
        await tap('提交答案');
        await must('90/100');
        await tap('查看结果');
        await tap('回到首页');
        assert.equal(
          await page.evaluate((k) => JSON.stringify(localStorage).includes(k), simulatedKey),
          false,
        );
        await page.reload();
        await must('继续练习');
        await tap('设置');
        await must('未配置 · 离线学习无需密钥');
        console.log('PASS simulated provider workflow with discarded test key', calls);
        assert.deepEqual(calls, [
          'connect',
          'translate',
          'extract',
          'retryable',
          'sentence',
          'grade',
          'grade',
          'sentence',
          'chinese',
          'evaluate',
        ]);
        assert.ok(requests.every((url) => url.startsWith('https://generativelanguage.googleapis.com/')));
        assert.deepEqual(bad, []);
        break;
      }
      case 'desktop': {
        await resize(1440, 950);
        await page.waitForTimeout(350);
        await tab('我的曲库');
        await tap('午夜电台');
        await tap('加入曲库');
        await must('练习这首歌');
        await tap('返回');
        await tab('学习首页');
        await must('继续练习');
        await tap('自定义练习');
        await must('本轮 5 题，每个单词只出现一次。');
        await tab('设置');
        await tap('每日目标');
        await input('每日目标（题）', '0');
        await tap('保存设置');
        await must('每日目标请填写 1 到 999 的整数。');
        await input('每日目标（题）', '20');
        await tap('保存设置');
        await must('设置已保存');
        await tab('学习首页');
        await must('0 / 20 题');
        await capture('desktop-back');
        await resize(360, 740);
        await page.waitForTimeout(300);
        await tab('曲库');
        await tap('午夜电台');
        await tap('逐句学单词');
        await must('信号');
        await tap('下一句');
        await must('杂音');
        await tap('上一句');
        await must('信号');
        await tap('返回');
        await tap('返回');
        await tab('首页');
        await must('继续练习');
        assert.deepEqual(requests, []);
        assert.deepEqual(bad, []);
        console.log(
          'PASS desktop sidebar, restored daily goal, narrow layout, custom practice and previous card',
        );
        break;
      }
    }
  } catch (error) {
    console.log('Issues', bad, requests);
    console.log((await show()).slice(-480));
    await capture('issue-' + flow);
    throw error;
  } finally {
    await page.context().close();
  }
}
(async () => {
  const browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH || undefined,
    headless: true,
  });
  try {
    for (const flow of ['study', 'library', 'ai', 'desktop']) await run(browser, flow);
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
