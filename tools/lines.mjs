// The whole script. id | who | mood | words   (words = what the page shows; `say` in cast.json changes only what is spoken)
// N 旁白 (= the butcher) · P 阿排 · M 媽媽 · W 狼校長 · H 母雞 · E 荷包蛋 · A 阿公 · S 香腸 · O 貢丸 · F 肉鬆 · K 豬血糕 · C 高麗菜
// Written the way people talk in Taipei (喔, 欸, 啦, 齁). Formal sentences make every voice slide towards a mainland newsreader.
export const SCRIPT = `
k0 P [curious] 欸，外面有沒有人啊？
k1 P [annoyed] 可以幫我開一下嗎？裡面很悶欸。
k2 P [excited] 欸，有人來了啦！

n1a N [gentle] 從前從前喔，有一隻小豬，叫做阿排。
p1a P [casual] 嗨，我是阿排啦！
n1b N [gentle] 他喔，還有四個兄弟姊妹。
s1a S [excited] 我叫香腸啦！
o1a O [proud] 我是貢丸啦。
f1a F [shy] 我是肉鬆。
k1a K [deadpan] 豬血糕。
n1c N [gentle] 名字喔，都是隔壁肉攤的老闆取的。
n1d N [proud] 他人很好欸，每個月都來幫大家量腰圍。
s1b S [excited] 哇，我又胖三公分了！
m1 M [tired] 我就叫你們不要吃那麼多嘛。
n1e N [casual] 翻頁的時候喔，如果有聽到慘叫……不要理他們喔。

n2a N [gentle] 阿公去年去台北的大飯店，就沒有再回來了。
n2b N [casual] 今年過年，飯店終於把他送回來了。
p2a P [impressed] 哇，阿公曬得好黑喔！
n2c N [proud] 他在飯店很紅欸，評價喔，四點八顆星。
m2a M [deadpan] 扣掉的零點二，一定是太鹹啦。
p2b P [casual] 媽，我以後也要去大飯店當主廚。
m2b M [casual] 可以啊，你記得站對邊就好。

n3a N [gentle] 阿排三歲的時候，第一次煎蛋。
p3a P [excited] 看我的啦。
n3b N [impressed] 他甩鍋很有天分欸。
h3a H [polite] 不好意思喔，請問有看到我兒子嗎？
e3 E [curious] 媽？
p3b P [nervous] 那個……你要加胡椒嗎？
h3b H [angry][shouting] 我的兒子啊！
n3c N [casual] 這件事，我們後面再說齁。

n4a N [gentle] 十八歲那年，阿排考上了藍帶廚藝學院。
n4b N [casual] 通知單上面寫，報到前三天不要吃東西，還要用鹽巴洗澡。
p4a P [impressed] 哇，好專業喔！
p4b P [relaxed] 啊，好舒服喔。
m4 M [confused] 兒子，這個步驟，媽媽好像在哪裡看過欸。
n4c N [satisfied] 他泡了三天，有夠入味。
p4c P [proud] 媽，我的皮膚變得好亮喔！

n5a N [gentle] 學校的校長喔，長得很慈祥。
w5a W [happy][greedy] 歡迎歡迎，食材！
w5b W [nervous] 沒有啦，我是說同學。歡迎同學。
p5a P [curious] 校長，你的牙齒好尖喔。
w5c W [proud] 我每天都有用牙線啊。
n5b N [casual] 新生報到，要先蓋章。
p5b P [excited] 媽，我合格了欸！

n6a N [casual] 第一堂課喔，就是認識食材。班上的同學，都不太講話。
w6a W [casual] 來，各位同學，這隻豬哪裡最好吃？
p6a P [excited] 校長！牠的身材跟我一模一樣欸！
w6b W [amused] 哎呀，這麼巧喔。
w6c W [dreamy] 里肌肉……
w6d W [dreamy] 五花肉……
w6e W [dreamy] 還有，豬腳……
w6f W [dreamy] 豬耳朵……
p6b P [laughing] 哈哈哈，很癢啦！
n6b N [impressed] 校長上課很投入，口水淹到第三排。
c6 C [scared][shouting] 救命啊！我、我不會游泳啊！

n7a N [gentle] 第二堂喔，是實作課。校長說……要先放鬆。
w7a W [soothing] 來，先敷臉。
w7b W [soothing] 再泡個澡。
w7c W [soothing] 最後去角質。
p7a P [relaxed] 這間學校也太好了吧，學費一定很貴。
w7d W [friendly] 免錢啦。你就是學費啊。
n7b N [casual] 夾一片火腿，再加一片起司。
n7c N [embarrassed] 啊，拿錯本了。

n8a N [gentle] 畢業考是泡溫泉喔。一百八十度的。
p8a P [curious] 校長，你不下來一起泡嗎？
w8a W [friendly] 你先泡，我等一下就開動。
o8 O [scared][shouting] 阿排！那不是溫泉，那是油鍋啦！
p8b P [confused] 等一下喔。書名那個豬排，是我喔？
n8b N [deadpan] 不然咧？
w8b W [excited][shouting] 那就，開動啦！
p8c P [panicked][shouting] 快翻頁！快點翻頁啦！
p8d P [panicked][shouting] 你還在看什麼，翻頁啊！
w8c W [annoyed] 欸，不要翻頁啦！

n9a N [gentle] 校長被書壓扁了，變成……薄片。
w9a W [confused] 我怎麼變這麼扁？
p9a P [friendly] 校長，你很熱喔？我幫你開電風扇啦。
n9b N [scolding] 欸，不要玩食物。
w9b W [angry] 沒關係，我自己打氣！
w9c W [panicked][shouting] 好了好了，不要再打了啦！

n10a N [casual] 然後喔，就有一個媽媽來了。
h10a H [angry] 是哪一個！把我兒子拿去煎！
p10a P [panicked] 他啦！都是他教我的！
w10a W [confused] 什麼兒子？我哪有教這個！
p10b P [excited][shouting] 校長，敷臉！
p10c P [excited][shouting] 泡澡！
p10d P [excited][shouting] 去角質！
w10b W [nervous] 同學，有話好說嘛。
n10b N [casual] 最後下鍋，炸到兩面金黃。
w10c W [relaxed] 欸，其實滿舒服的欸。

n11a N [proud] 阿排終於當上主廚了，還拿到藍帶喔。
n11b N [proud] 招牌菜喔，是藍帶狼排。每天只賣一份。
w11a W [polite] 不好意思，可以幫我翻面嗎？
w11b W [relieved] 謝謝，那面有點燙。
n11c N [proud] 評價喔，四點九顆星。
a11 A [casual] 齁，輸了啦。
m11a M [deadpan] 皮很脆，肉有點柴。
p11 P [proud] 媽，我有站對邊喔！
m11b M [gentle] 有，媽媽有看到。

n12a N [gentle][casual] 後來喔，大家就過著……幸福快樂的日子啦。
n12b N [gentle] 好，講完了，趕快去睡。
n12c N [curious] 咦，你怎麼還沒睡？
n12d N [casual] 你問我怎麼知道得這麼清楚喔？
n12e N [proud] 因為他們的名字喔……都是我取的啊。
n12f N [sad] 現在的豬都自己開店了，我這邊有點缺貨。
n12g N [friendly] 來，手舉高，我幫你量一下。
n12h N [satisfied] 嗯，不錯喔，最近有長肉。
n12j N [friendly] 我也幫你取個名字，就叫控肉，好不好？
p12 P [panicked][shouting] 快點，快點把書關起來！
n12k N [disappointed] 唉，又缺貨了。
n12i N [gentle] 晚安。

x1 P [laughing] 不要捏我啦！
x2 P [annoyed] 我最近有瘦好不好。
x3 S [annoyed] 不要拉我，我會變長！
x4 O [scared] 欸，不要讓我滾下去！
x5 F [annoyed] 你害我掉毛了啦。
x6 K [deadpan] 幹嘛。
x7 M [tired] 你有沒有吃飽？
x8 H [annoyed] 看什麼看！
x9 W [annoyed] 不要碰我的鬍子，會掉。
x10 W [casual] 你什麼都沒看到喔。
x11 C [annoyed] 我只是一顆高麗菜欸。
x12 E [shy] 欸，你是不是我爸爸？
x13 A [proud] 我那天賣到完售欸。
x14 S [excited] 老闆，我要加辣！
`.trim().split('\n').filter(Boolean).map((l) => {
  const m = l.match(/^(\S+) (\w) ((?:\[[^\]]*\])+) (.+)$/)
  if (!m) throw Error('line? ' + l)
  return { id: m[1], who: m[2], tags: m[3], text: m[4] }
})
if (new Set(SCRIPT.map((l) => l.id)).size !== SCRIPT.length) throw Error('an id is used twice')
