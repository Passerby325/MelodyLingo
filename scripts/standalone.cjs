// A local, single-file build. No server, external scripts or asset downloads.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../dist');
const read = (file) => fs.readFileSync(path.join(root, file));
let html = read('index.html').toString();
const match = html.match(/<script src="(\/_expo\/[^"]+\.js)"[^>]*><\/script>/);
if (!match) throw new Error('Expo export does not contain a single entry script.');
const bundle = read(match[1])
  .toString()
  .replace(
    /"(\/assets\/[^"]+?\.png)"/g,
    (_, file) => '"data:image/png;base64,' + read(file).toString('base64') + '"',
  )
  .replace(/<\/script/gi, '<\\/script');
html = html
  .replace('lang="en"', 'lang="zh-CN"')
  .replace('/favicon.ico', 'data:image/x-icon;base64,' + read('favicon.ico').toString('base64'))
  .replace(match[0], () => '<script>' + bundle + '</script>');
if (!bundle.includes('data:image/png;base64,')) throw new Error('Assets were not embedded.');
fs.writeFileSync(path.join(root, 'MelodyLingo.html'), html);
console.log('Saved dist/MelodyLingo.html');
