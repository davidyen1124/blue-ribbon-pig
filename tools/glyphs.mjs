// Outlines of the 3D lettering → src/glyphs.json.   node tools/glyphs.mjs   (T: titles, old Taiwanese shop lettering · W: sound words, fat and round)
import opentype from 'opentype.js'
import { execFileSync } from 'node:child_process'
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
const T = '0123456789藍帶豬排好名字大飯店第一顆蛋錄取通知校長認識食材放鬆下畢業考薄片照譜做新開幕晚安狼完合格', W = '第一二三天控肉合格啪砰咚滋咻啵嘎哇轟噗嘩噹喀咕嚕鏘呸嗝完！？～'
const venv = process.env.HOME + '/Projects/RiceBallRiot/.venv/bin/python', dir = tmpdir() + '/brp-glyphs'; mkdirSync(dir, { recursive: true })
const cut = (font, chars, wght) => {
  execFileSync(venv, ['-m', 'fontTools.subset', `art/fonts/${font}.ttf`, '--text=' + chars, `--output-file=${dir}/${font}.ttf`])
  if (wght) execFileSync(venv, ['-m', 'fontTools.varLib.instancer', `${dir}/${font}.ttf`, 'wght=' + wght, '-o', `${dir}/${font}.ttf`, '-q'])
  const b = readFileSync(`${dir}/${font}.ttf`), f = opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), k = 1000 / f.unitsPerEm, out = {}
  for (const ch of new Set(chars)) { const g = f.charToGlyph(ch); if (!g.index) throw Error('no ' + ch + ' in ' + font); const r = [Math.round(g.advanceWidth * k)], n = Math.round; for (const c of g.getPath(0, 0, 1000).commands) { if (c.type === 'M') r.push(0, n(c.x), n(-c.y)); else if (c.type === 'L') r.push(1, n(c.x), n(-c.y)); else if (c.type === 'Q') r.push(2, n(c.x1), n(-c.y1), n(c.x), n(-c.y)); else if (c.type === 'C') r.push(3, n(c.x1), n(-c.y1), n(c.x2), n(-c.y2), n(c.x), n(-c.y)) } out[ch] = r }
  return out
}
const o = { T: cut('lubrifont', T), W: cut('goround', W, 900) }; writeFileSync('src/glyphs.json', JSON.stringify(o)); console.log(Object.keys(o.T).length + Object.keys(o.W).length, 'glyphs', JSON.stringify(o).length, 'bytes')
