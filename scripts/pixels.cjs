// Original pixel art. All coordinates below are in grid cells, never antialiased.
// Run "node scripts/pixels.cjs" at the repository root to rebuild the PNGs.
const { writeFileSync, mkdirSync } = require('node:fs');
const { deflateSync, crc32 } = require('node:zlib');
mkdirSync('assets/pixels', { recursive: true });
const uint = (n) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
};
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([uint(data.length), body, uint(crc32(body))]);
};
let W, H, grid;
function canvas(w, h, c = '') {
  W = w;
  H = h;
  grid = Array.from({ length: h }, () => Array(w).fill(c));
}
function save(path, scale = 4) {
  const bytes = Buffer.alloc((1 + 4 * W * scale) * H * scale);
  const cache = new Map([['', 0]]);
  let offset = 0;
  for (let y = 0; y < H * scale; y++) {
    offset++;
    for (let x = 0; x < W * scale; x++) {
      const color = grid[Math.floor(y / scale)][Math.floor(x / scale)];
      if (!cache.has(color)) cache.set(color, parseInt(color + 'ff', 16));
      bytes.writeUInt32BE(cache.get(color), offset);
      offset += 4;
    }
  }
  writeFileSync(
    'assets/' + path + '.png',
    Buffer.concat([
      Buffer.from('89504e470d0a1a0a', 'hex'),
      chunk('IHDR', Buffer.concat([uint(W * scale), uint(H * scale), Buffer.from([8, 6, 0, 0, 0])])),
      chunk('IDAT', deflateSync(bytes, { level: 9 })),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  );
}
function r(x, y, w, h, c) {
  for (let iy = Math.max(y, 0); iy < Math.min(y + h, H); iy++)
    grid[iy].fill(c, Math.max(x, 0), Math.max(0, Math.min(x + w, W)));
}
function line(x1, y1, x2, y2, c, thick = 1) {
  const n = Math.max(1, Math.abs(x1 - x2), Math.abs(y1 - y2));
  for (let i = 0; i <= n; i++)
    r(x1 + Math.round(((x2 - x1) * i) / n), y1 + Math.round(((y2 - y1) * i) / n), thick, thick, c);
}
function path(c, coords, thick = 1) {
  for (let i = 2; i < coords.length; i += 2) line(...coords.slice(i - 2, i + 2), c, thick);
}
function oval(x, y, rx, ry, c) {
  for (let j = -ry; j <= ry; j++) {
    const w = Math.floor((rx + 0.4) * Math.sqrt(1 - (j / (ry + 0.3)) ** 2));
    r(x - w, y + j, w * 2 + 1, 1, c);
  }
}
function box(x, y, w, h, c, b = 2) {
  r(x + b, y, w - b * 2, h, c);
  r(x, y + b, w, h - b * 2, c);
  if (b > 1) r(x + 1, y + 1, w - 2, h - 2, c);
}
const ink = '242332',
  white = 'fff9e9',
  gold = 'ffba45',
  orange = 'ff8038',
  coral = 'ed5643';
const pal = {
  '#': ink,
  o: '383545',
  h: '514860',
  a: gold,
  f: orange,
  b: coral,
  w: white,
  p: 'ff9988',
  s: 'efceaa',
  y: 'ffe577',
  g: '62bd94',
  d: '348781',
  v: 'a69ef8',
  u: '7563ce',
};
function sprite(x, y, picture, scale = 1, extra = {}) {
  picture
    .trim()
    .split('\n')
    .forEach((row, j) =>
      [...row.trim()].forEach((part, i) => {
        if (part !== '.') r(x + i * scale, y + j * scale, scale, scale, extra[part] || pal[part]);
      }),
    );
}
const catFace = `
..............##########..............
...........###ffaaaaaaff###...........
..........##faayyyyyyyaaaf##..........
....##..##faay##########yaaf##..##....
...#oh##ffaa##..........##yaaf##ho#...
...#ooh##af#..............#fa##hoo#...
..##ohhoo####################oohho##..
..#ohpphoohhhhhhhhhhhhhhhhhooohppho#..
..#ohpppoooooooooooooooooooooopppho#..
..#ohppooooooooooooooooooooooooppho#..
..#hooooooooooooooooooooooooooooooh#..
..#oooooooooooooooooooooooooooooooo#..
..#oooooooooooooooooooooooooooooooo#..
.##oooooooooooooooooooooooooooooooo##.
.##ooooo###oooooooooooo###ooooooooo##.
###oooo#ww##oooooooooo#ww##ooooo######
#a#oooo#ww##oooooooooo#ww##oooo#faaya#
#f#oooo#####oooooooooo#####oooo#faywa#
#f#oooo#####oooooooooo#####ooo##faaya#
#b#ooooo###ooooopp ooooo###oooo##faaaa#
#b#ooooooooooooo##oooooooooooo##faaaa#
##oohpppooooo#oo##oo#oooohpppo##ffaa f#
.#oohpppoooooo##oo##ooooohpppo##bffff#
.#ooooooooooooooooooooooooooooo#bbffb#
..#ooooooooooooooooooooooooooooo######
...##oooooooooooooooooooooooooo##.....
.....###oooooooooooooooooooo###.......
........####################..........`.replaceAll(' ', '');
const body = `
................############...............
..............##oooooooooooo##.............
.............#oooooooooooooooo#............
............#oooooowwwwoooooooo#...........
...........#oooooowwwwwwoooooooo#..........
..........#ooooooowwwwwwwoooooooo#.........
..........#oooooowwwwwwwwooooooooo#.....##.
.........#oooooowwwwwwwwwwooooooooo#...#ho#
.........#oooooowwwwwwwwwwooooooooo#...#oo#
.........#oooooowwwwwwwwwwoooooooooo#..#oo#
.........#ooooooswwwwwwwwooooooooooo#..#oo#
........#ooooooooswwwwwwwooooooooooo###ooo#
........#ooooooooswwwwwwwoooooooooooooooo#.
........#oooooooossssssssooooooooooooooo#..
........#oo###oooossssssoooooo####oooo##...
.......##owwww#oooo####ooooo#wwwws####.....
........#wwwww#ooo######ooo#wwwwww#........
.........#########......##########.........`;
function cat(x, y) {
  sprite(x - 5, y + 24, body);
  sprite(x, y, catFace);
  box(x + 30, y + 14, 10, 11, ink);
  box(x + 31, y + 15, 8, 9, coral);
  box(x + 32, y + 15, 7, 8, orange);
  box(x + 32, y + 15, 7, 6, gold);
  r(x + 34, y + 16, 3, 1, white);
  r(x + 33, y + 17, 1, 2, white);
  r(x + 7, y + 21, 3, 1, 'ff9783');
  r(x + 23, y + 21, 3, 1, 'ff9783');
}
function note(x, y, c = ink) {
  sprite(
    x,
    y,
    `
....###.
....####
....#.##
....#..#
....#...
.####...
#####...
####....`,
    1,
    { '#': c },
  );
}
function star(x, y, c = white, size = 2) {
  r(x - size, y, size * 2 + 1, 1, c);
  r(x, y - size, 1, size * 2 + 1, c);
  if (size >= 3) r(x - 1, y - 1, 3, 3, c);
}
function deck(x, y) {
  r(x + 3, y, 4, 2, ink);
  r(x + 9, y, 3, 2, ink);
  box(x, y + 1, 25, 16, ink);
  box(x + 1, y + 2, 23, 14, orange, 1);
  r(x + 2, y + 2, 21, 1, 'ffdb77');
  r(x + 1, y + 4, 21, 10, gold);
  r(x + 2, y + 14, 20, 1, orange);
  r(x + 3, y + 15, 20, 1, coral);
  box(x + 3, y + 4, 16, 9, ink, 1);
  r(x + 4, y + 5, 14, 7, 'fceeca');
  r(x + 4, y + 6, 14, 1, coral);
  box(x + 5, y + 7, 12, 4, ink, 1);
  for (const dx of [6, 14]) r(x + dx, y + 8, 2, 2, white);
  r(x + 20, y + 5, 2, 3, ink);
  r(x + 20, y + 9, 2, 3, ink);
}
function cloud(x, y, light, shadow) {
  const bumps = [
    [0, 0, 13, 3],
    [10, -3, 10, 5],
    [22, -8, 11, 10],
    [28, -10, 10, 10],
    [37, -6, 9, 7],
    [44, -3, 9, 5],
    [54, 0, 10, 2],
  ];
  for (const [dx, dy, w, h] of bumps) oval(x + dx, y + dy, w, h, light);
  r(x - 9, y + 1, 81, 2, light);
  r(x + 7, y + 3, 55, 2, shadow);
  r(x + 20, y + 5, 20, 1, shadow);
  if (light !== shadow)
    for (const [dx, dy, w, h] of [
      [10, 0, 7, 2],
      [18, -2, 6, 4],
      [26, 0, 6, 3],
      [35, -1, 6, 5],
      [42, 0, 7, 3],
    ])
      oval(x + dx, y + dy, w, h, shadow);
}
function hill(y, c, points) {
  for (let i = 2; i < points.length; i += 2) {
    const [x1, h1, x2, h2] = points.slice(i - 2, i + 2);
    for (let x = x1; x <= x2; x++) {
      const height = h1 + Math.round(((h2 - h1) * (x - x1)) / (x2 - x1));
      r(x, y - height, 1, height, c);
    }
  }
}
function coast(small) {
  const w = small ? 176 : 320,
    h = small ? 112 : 96;
  canvas(w, h, '91dcef');
  const sx = w - 98,
    horizon = small ? 78 : 58;
  const y = horizon;
  r(0, 15, w, 14, 'a0e2ef');
  r(0, 29, w, 16, 'b6ebed');
  r(0, 45, w, y - 45, 'd4f2e8');
  if (small) {
    r(0, 0, w, 31, 'a0e2ef');
    r(0, 31, w, 29, 'b6ebed');
  }
  const sunX = small ? 109 : w - 104;
  oval(sunX, y - 25, 16, 16, 'ffed96');
  oval(sunX, y - 25, 14, 14, 'ffcf67');
  cloud(w - (small ? 48 : 78), y - 24, 'fff9e7', 'ffe3b8');
  cloud(w - 30, y - 44, 'fff9e7', 'ffe3b8');
  cloud(w - (small ? 152 : 193), y - 13, 'fff9e7', 'ffe3b8');
  r(w - 136, y - 27, 28, 2, white);
  r(w - 126, y - 29, 10, 2, white);
  r(w - 151, y - 25, 14, 1, white);
  if (!small) {
    cloud(-40, 13, 'effcf2', 'effcf2');
    cloud(96, -5, 'effcf2', 'effcf2');
    r(150, 10, 20, 2, white);
    r(146, 12, 8, 1, white);
    r(68, 13, 18, 2, 'd4f2e8');
  } else {
    cloud(-39, -1, 'effcf2', 'effcf2');
    cloud(76, 6, 'effcf2', 'effcf2');
  }
  hill(y, '81c4c7', [
    0,
    2,
    w - 210,
    3,
    w - 193,
    10,
    w - 184,
    8,
    w - 168,
    14,
    w - 151,
    6,
    w - 140,
    8,
    w - 118,
    2,
    w - 100,
    4,
    w - 96,
    2,
    w,
    1,
  ]);
  hill(y, '459ba6', [
    0,
    0,
    w - 190,
    1,
    w - 174,
    9,
    w - 164,
    6,
    w - 158,
    8,
    w - 140,
    2,
    w - 136,
    3,
    w - 124,
    0,
    w,
    0,
  ]);
  r(0, y, w, 50, '42b5c1');
  r(0, y, w, 3, '7ed8d7');
  r(0, y + 3, w, 1, white);
  for (let i = 0; i < 72; i++) {
    const x = (i * 71) % w,
      dy = (i * 17) % 31;
    r(x, y + dy, (i % 9) + 2, 1, ['8de1d5', '5ccacc', '87e1d2', '3198ae'][i % 4]);
  }
  for (let i = 0; i < 21; i++)
    r(sunX - 12 + ((i * 11) % 20), y + ((i * 5) % 23), 2 + (i % 7), 1, i % 3 ? 'fff3b2' : white);
  for (const [dx, dy] of [
    [-24, 9],
    [20, 15],
    [-56, 14],
    [-8, 18],
  ])
    star(sunX + dx, y + dy, white, 1);
  const l = small ? 87 : 175;
  hill(y + 10, '285873', [
    l - 41,
    0,
    l - 30,
    9,
    l - 16,
    10,
    l - 8,
    15,
    l + 8,
    14,
    l + 12,
    9,
    l + 21,
    4,
    l + 22,
    0,
  ]);
  hill(y + 6, '358676', [l - 38, 0, l - 29, 7, l - 20, 6, l - 10, 12, l + 10, 10, l + 17, 0]);
  hill(y + 2, '94c85a', [l - 27, 3, l - 16, 8, l - 10, 7, l, 9, l + 7, 7, l + 14, 0]);
  r(l - 3, y - 21, 7, 15, white);
  r(l + 2, y - 21, 2, 15, 'e7bb9e');
  r(l - 4, y - 10, 9, 5, white);
  r(l - 3, y - 16, 7, 4, coral);
  r(l + 2, y - 16, 2, 4, 'b8423c');
  r(l - 4, y - 22, 9, 2, ink);
  r(l - 3, y - 27, 7, 5, ink);
  r(l - 2, y - 26, 5, 4, gold);
  r(l, y - 26, 1, 4, white);
  r(l, y - 33, 1, 5, ink);
  r(l - 4, y - 28, 9, 2, coral);
  r(l - 2, y - 30, 5, 2, coral);
  r(l - 1, y - 9, 2, 4, ink);
  r(l - 1, y - 19, 2, 2, ink);
  r(l - 13, y - 10, 8, 5, white);
  r(l - 12, y - 8, 2, 2, ink);
  r(l - 14, y - 11, 10, 2, coral);
  r(l - 12, y - 13, 6, 2, coral);
  r(l + 12, y + 10, 15, 1, white);
  r(l - 17, y + 10, 23, 1, white);
  for (const [x, yy] of [
    [sunX - 14, y - 40],
    [sunX + 16, y - 46],
    [sunX + 8, y - 41],
  ])
    path('344367', [x - 3, yy - 1, x - 1, yy, x, yy + 2, x + 2, yy, x + 4, yy - 1]);
  for (const [x, yy] of [
    [w - 89, y + 3],
    [w - 190, y + 15],
  ]) {
    r(x, yy, 10, 1, ink);
    r(x + 1, yy + 1, 8, 1, ink);
    r(x + 5, yy - 8, 1, 8, ink);
    for (let i = 0; i < 6; i++)
      r(x + 4 - Math.floor(i * 0.7), yy - 7 + i, 1 + Math.floor(i * 0.7), 1, white);
  }
  const floor = h - 15;
  for (let x = 0; x < w; x += 11) {
    const v = (7 * x) % 17;
    oval(x, h - 5 - v, 12, 8, '306e62');
    oval(x + 2, h - 7 - v, 10, 7, '5d9b51');
    oval(x + 1, h - 9 - v, 8, 4, '9ccc56');
    for (let i = 0; i < 6; i++)
      r(x + i * 4 - 8, h - 9 - v + ((i * 11) % 7), 3, 2, i % 2 ? '458451' : 'c9df6d');
    if (v % 2) star(x, h - 10 - v, white, 1);
  }
  // Wooden sill, cable and a pocket cassette player
  r(0, floor, w, 20, ink);
  r(0, floor + 2, w, 5, 'ffc174');
  r(0, floor + 3, w, 3, 'ffdf97');
  r(0, floor + 7, w, 1, 'aa5743');
  r(0, floor + 8, w, 6, 'c5744d');
  r(0, floor + 8, w, 2, 'b46247');
  for (let i = 0; i < 19; i++) r((i * 37) % w, floor + 10 + (i % 3), (i % 6) + 2, 1, 'a95841');
  const x = w - 58,
    cy = floor - 40;
  oval(x + 16, floor + 3, 23, 2, 'd38856');
  oval(x - 18, floor + 4, 16, 1, 'd38856');
  cat(x, cy);
  path(
    ink,
    [
      x + 36,
      cy + 21,
      x + 40,
      cy + 23,
      x + 40,
      floor - 2,
      x + 36,
      floor + 2,
      x + 20,
      floor + 4,
      x + 9,
      floor + 4,
      x + 1,
      floor + 2,
      x - 10,
      floor + 2,
      x - 12,
      floor - 4,
    ],
    1,
  );
  deck(x - 32, floor - 14);
  note(x - 13, cy + 5, ink);
  note(x + 38, cy - 11, ink);
  star(x - 4, cy - 5, white);
  star(x + 33, cy - 9, white, 1);
  // Clear paper for the live UI, with a stepped cloud edge
  if (!small) {
    note(110, 20, '498199');
    star(106, 32, white, 2);
    star(114, 38, white, 1);
  }
  save('pixels/coast' + (small ? '-phone' : ''));
}
coast(false);
coast(true);
function album(name) {
  canvas(48, 48, '93ddf6');
  if (name === 'coast') {
    oval(14, 14, 8, 8, 'ffd054');
    r(0, 24, 48, 24, '349fbc');
    cloud(37, 18, white, 'ffd8a7');
    r(0, 12, 11, 2, white);
    hill(38, '34857c', [15, 0, 32, 16, 48, 6]);
    hill(34, '91cc59', [20, 0, 29, 11, 37, 10, 48, 0]);
    r(30, 10, 5, 15, white);
    r(30, 13, 5, 3, coral);
    r(30, 19, 5, 3, coral);
    r(29, 7, 7, 4, ink);
    r(31, 8, 3, 2, gold);
    r(29, 6, 7, 2, coral);
    r(31, 4, 3, 2, coral);
    for (const [x, y] of [
      [12, 28],
      [7, 34],
      [24, 41],
      [15, 39],
      [37, 43],
    ])
      star(x, y, white, 2);
    r(4, 25, 14, 1, white);
    r(10, 29, 8, 1, gold);
    r(1, 42, 9, 1, '7bdfd6');
  }
  if (name === 'radio') {
    r(0, 0, 48, 48, '484175');
    r(0, 14, 48, 20, '705593');
    r(0, 22, 48, 18, '9573b7');
    oval(12, 11, 7, 7, 'ffe990');
    oval(15, 9, 6, 6, '484175');
    for (const [x, y] of [
      [23, 15],
      [28, 7],
      [41, 9],
      [34, 14],
      [4, 19],
    ])
      star(x, y, white, 1);
    for (const [x, h] of [
      [0, 18],
      [7, 13],
      [15, 20],
      [24, 11],
      [34, 14],
      [40, 22],
    ]) {
      r(x, h, 9, 30, '38335c');
      for (let i = 0; i < 8; i++) r(x + 1 + (i % 2) * 4, h + 2 + i * 2, 2, 2, i % 3 ? gold : '9877b0');
    }
    r(0, 37, 48, 11, ink);
    r(0, 38, 48, 3, 'df976e');
    r(0, 41, 48, 7, 'ad5e61');
    path(ink, [31, 27, 39, 9], 2);
    deck(12, 23);
  }
  if (name === 'summer') {
    r(0, 0, 48, 48, '9ce9de');
    cloud(36, 9, white, white);
    hill(48, '59ae7c', [0, 22, 23, 31, 49, 25]);
    hill(48, 'a6d359', [0, 30, 32, 23, 49, 24]);
    for (let i = 0; i < 31; i++) star((i * 7) % 48, 23 + ((i * 11) % 25), i % 2 ? white : gold, 1);
    box(10, 12, 28, 22, ink);
    r(11, 13, 26, 20, white);
    path('c68352', [11, 32, 22, 22, 25, 22, 36, 32]);
    path(ink, [11, 14, 23, 25, 25, 25, 36, 14]);
    sprite(
      20,
      20,
      `
.bb...bb.
bffb.bffb
bfffbfffb
.bfffffb.
..bfffb..
...bfb...
....b....`,
    );
  }
  save('pixels/' + name + '-cover');
}
for (const name of ['coast', 'radio', 'summer']) album(name);
function icon(name, art) {
  canvas(26, 26);
  sprite(0, 0, art);
  save('pixels/' + name);
}
canvas(26, 26);
for (const [z, c] of [
  [10, ink],
  [9, white],
  [8, coral],
  [6, white],
  [4, coral],
  [2, white],
])
  oval(12, 14, z, z, c);
path(ink, [12, 13, 22, 3], 2);
sprite(
  18,
  0,
  `
....##..
...#g#..
..#gg###
.#ggggg#
#ggggg#.
#gggg#..
#####...`,
);
star(4, 4, ink);
star(23, 21, ink, 1);
save('pixels/choice');
canvas(26, 26);
box(1, 4, 20, 21, ink);
box(2, 5, 18, 19, white, 1);
r(2, 21, 18, 2, 'cfc4bc');
r(2, 7, 18, 1, coral);
for (let i = 4; i < 20; i += 4) box(i, 2, 2, 5, ink, 1);
for (let i = 10; i <= 19; i += 3) r(5, i, 11, 1, '918b99');
for (const [c, t, x, y] of [
  [ink, 7, 8, 15],
  [orange, 5, 9, 16],
  [gold, 4, 9, 16],
  ['ffe695', 2, 9, 16],
])
  line(x, y, x + 11, y - 11, c, t);
sprite(
  7,
  16,
  `
.##....
.#w##..
#wwws##
#wwss#.
###s#..
####...`,
);
sprite(
  18,
  3,
  `
..###...
.##bb#..
##bppb#.
.##bppb#
..##bb#.
...###..
....#...`,
);
save('pixels/fill');
icon(
  'translate',
  `
...#############..........
..#wwwwwwwwwwwww#.........
.#wwwwwwwwwwwwwww#........
.#wwwvww#wwwwwwww#........
.#wwwwww#wwwwwwww#........
.#www#######wwwww#........
.#www#ww#ww#wwwww#........
.#www#ww#ww#wwwww#........
.#www#######wwwwww####....
.#wwwwww#ww###########....
.#wwwwww#w#vvvvvvvvvvv#...
.#swwwww#w#vvvvvvvvvvv#...
..#sssssss#vvvv###vvvv#...
...###ws###vvv#vvv#vvv#...
....#ws#..#vvv#vvv#vvv#...
....#s#...#vvv#####vvv#...
....##....#vvv#vvv#vvv#...
..........#vvv#vvv#vvv#...
..........#uuuuuuuuuuu#...
...........#######vu##....
.................#vu#.....
..................#u#.....
...................##.....`,
);
icon(
  'fire',
  `
.............##...........
............#f#...........
...........#ffb#..........
..........#faaf#..........
.........#fayaaf#.........
.........#fayaaff#..#.....
......#.#ffayyaaaf##f#....
.....#f##faayyyyaafff#....
.....#fffaayyyyyyaaaff#...
....#ffaaayyyyyyyyyaaf#...
....#faayyyyyyyyyyyaaf#...
....#faayyyywwyyyyaaff#...
....#ffaayywwwwyyaaffb#...
.....#ffaaywwwwyaaffb#....
......#bffaayyaaffbb#.....
.......##bbbffbbbb##......
.........#########........`,
);
canvas(48, 48);
cat(4, 3);
save('pixels/cat');
canvas(64, 64, 'ffcc56');
sprite(12, 18, catFace);
note(49, 8);
star(10, 13, white, 3);
star(51, 48, white, 2);
save('icon', 16);
save('favicon', 1);
canvas(64, 64);
sprite(12, 18, catFace);
save('adaptive-icon', 16);
save('splash-icon', 16);
