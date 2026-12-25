// The whole script. id | who | tags | words   (words = what the page shows; `say` in cast.json changes only what is spoken)
// N 旁白 (= the butcher) · P 阿排 · M 媽媽 · W 狼校長 · H 母雞 · E 荷包蛋 · A 阿公 · S 香腸 · O 貢丸 · F 肉鬆 · K 豬血糕 · C 高麗菜
export const SCRIPT = `
k0 P [台灣腔][curious] 外面有人嗎？
k1 P [台灣腔][annoyed] 可以幫我開一下嗎？裡面好悶喔。
k2 P [台灣腔][excited] 欸，有人來了！

n1a N [台灣腔][gentle][bedtime story] 從前從前，有一隻小豬，叫做阿排。
p1a P [台灣腔][excited] 大家好，我是阿排！
n1b N [台灣腔][gentle][bedtime story] 他還有四個兄弟姊妹。
s1a S [台灣腔][excited] 我叫香腸！
o1a O [台灣腔][excited] 我叫貢丸！
f1a F [台灣腔][shy] 我是肉鬆。
k1a K [台灣腔][deadpan] 豬血糕。
n1c N [台灣腔][gentle][bedtime story] 名字都是隔壁肉攤的老闆取的。
n1d N [台灣腔][gentle][proud] 他人很好，每個月都來幫大家量腰圍。
s1b S [台灣腔][excited] 又胖了三公分！
m1 M [台灣腔][tired][worried] 我就叫你們不要吃那麼多。
n1e N [台灣腔][gentle][casual] 小朋友，翻頁的時候如果聽到慘叫，不要理他們。

n2a N [台灣腔][gentle][bedtime story] 阿公去年搬去台北的大飯店，就沒有再回來。
n2b N [台灣腔][gentle][casual] 今年過年，飯店終於把他送回來了。
p2a P [台灣腔][impressed] 哇，阿公曬得好黑喔！
n2c N [台灣腔][gentle][proud] 他在飯店很受歡迎，評價四點八顆星。
m2a M [台灣腔][deadpan] 扣零點二，一定是太鹹。
p2b P [台灣腔][excited][determined] 媽，我長大也要去大飯店，當主廚！
m2b M [台灣腔][deadpan] 可以啊。記得站對邊就好。

n3a N [gentle][bedtime story] 阿排三歲的時候，第一次煎蛋。
p3a P [台灣腔][excited] 看我的！
n3b N [台灣腔][gentle][impressed] 他甩鍋很有天分。
h3a H [台灣腔][polite][worried] 不好意思，請問有看到我兒子嗎？
e3 E [台灣腔][curious] 媽？
p3b P [台灣腔][nervous] 那個……要加胡椒嗎？
h3b H [台灣腔][angry][shouting] 我的兒子啊！
n3c N [台灣腔][gentle][casual] 這件事，我們後面再說。

n4a N [台灣腔][gentle][bedtime story] 十八歲那年，阿排考上了藍帶廚藝學院。
n4b N [台灣腔][formal] 錄取通知上寫，報到前三天，請勿進食，並用鹽巴洗澡。
p4a P [台灣腔][impressed] 哇，好專業喔！
p4b P [台灣腔][relaxed] 啊，好舒服喔。
m4 M [台灣腔][confused] 兒子，這個步驟，媽媽好像在哪裡看過。
n4c N [台灣腔][gentle][satisfied] 他泡了三天，非常入味。
p4c P [台灣國語][proud] 媽，我的皮膚變得好亮喔！

n5a N [台灣腔][gentle][bedtime story] 藍帶學院的校長，長得非常慈祥。
w5a W [台灣腔][grand][excited] 歡迎，食材！
w5b W [台灣腔][nervous] 我是說，同學。歡迎同學。
p5a P [台灣腔][curious] 校長，你的牙齒好尖喔。
w5c W [台灣腔][proud] 我每天都有用牙線。
n5b N [台灣腔][gentle][casual] 新生報到，要先蓋章。
p5b P [台灣腔][excited][shouting] 我合格了！媽，我合格了！

n6a N [台灣腔][gentle][bedtime story] 第一堂課，認識食材。班上同學都很安靜。
w6a W [台灣腔][teacher] 各位同學，這隻豬，哪裡最好吃？
p6a P [台灣腔][excited] 校長！牠的身材跟我一模一樣！
w6b W [台灣腔][deadpan] 哎呀，好巧喔。
w6c W [台灣腔][dreamy] 里肌肉……
w6d W [台灣腔][longing][slow] 五花肉……
w6e W [台灣腔][dreamy] 還有，豬腳……
w6f W [台灣腔][longing][slow] 豬耳朵……
p6b P [台灣腔][laughing] 哈哈哈，很癢耶！
n6b N [台灣腔][gentle][impressed] 校長上課很投入，口水淹到第三排。
c6 C [台灣腔][scared] 救命啊，我不會游泳！

n7a N [台灣腔][gentle][bedtime story] 第二堂是實作課。校長說，要先放鬆。
w7a W [台灣腔][soothing] 來，先敷臉。
w7b W [台灣腔][soothing] 再泡個澡。
w7c W [台灣腔][soothing] 最後去角質。
p7a P [台灣腔][relaxed] 這間學校好好喔，學費一定很貴。
w7d W [台灣腔][friendly] 不用錢啦。你就是學費。
n7b N [台灣腔][reading a recipe] 夾一片火腿，再夾一片起司。
n7c N [台灣腔][embarrassed] 啊，拿錯本了。

n8a N [台灣腔][gentle][bedtime story] 畢業考是泡溫泉，一百八十度。
p8a P [台灣腔][curious] 校長，你不下來一起泡嗎？
w8a W [台灣腔][friendly] 你先泡，我等一下就開動。
o8 O [台灣腔][scared][shouting] 阿排！那不是溫泉，那是油鍋！
p8b P [台灣腔][confused][slow] 等一下。所以書名那個豬排，是我？
n8b N [台灣腔][deadpan] 不然咧？
w8b W [台灣腔][excited] 開動啦！
p8c P [台灣腔][panicked][shouting] 快翻頁！快點翻頁！
p8d P [台灣腔][panicked][shouting] 你還在看什麼，翻頁啊！
w8c W [台灣腔][panicked][shouting] 等一下，不要翻！

n9a N [台灣腔][gentle][bedtime story] 校長被夾在書裡，變成薄片。
w9a W [台灣腔][confused] 我怎麼變得這麼薄？
p9a P [台灣國語][friendly] 校長，你會熱嗎？我幫你開電風扇。
n9b N [台灣腔][gentle][strict] 小朋友，不要玩食物。
w9b W [台灣腔][angry] 沒關係，我可以自己打氣！
w9c W [台灣腔][panicked][shouting] 好了好了，不要再打了！

n10a N [台灣腔][gentle][bedtime story] 這時候，有一位媽媽來了。
h10a H [台灣腔][angry][shouting] 是誰把我兒子煎了！
p10a P [台灣腔][panicked] 是他！他教我的！
w10a W [台灣腔][confused] 什麼兒子？我沒有教過這個！
p10b P [台灣腔][excited][shouting] 校長，敷臉！
p10c P [台灣腔][excited][shouting] 泡澡！
p10d P [台灣腔][excited][shouting] 去角質！
w10b W [台灣腔][nervous] 同學，我們好好談。
n10b N [台灣腔][reading a recipe] 最後下鍋，炸到兩面金黃。
w10c W [台灣腔][relaxed] 欸，其實滿舒服的。

n11a N [台灣腔][gentle][proud] 阿排終於成為主廚，還拿到了藍帶。
n11b N [台灣腔][gentle][proud] 招牌菜，藍帶狼排，每日限量一份。
w11a W [台灣腔][polite] 不好意思，可以幫我翻面嗎？
w11b W [台灣腔][relieved] 謝謝，那面有點燙。
n11c N [台灣腔][gentle][proud] 評價四點九顆星。
a11 A [台灣腔][annoyed] 可惡，輸了。
m11a M [台灣腔][deadpan] 皮很酥，肉有點柴。
p11 P [台灣國語][proud] 媽，我有站對邊喔！
m11b M [台灣腔][gentle][proud] 嗯，媽媽有看到。

n12a N [台灣腔][gentle][bedtime story] 從此以後，大家都過著幸福快樂的日子。
n12b N [台灣腔][gentle][sleepy] 好，故事說完了。
n12c N [台灣腔][gentle][curious] 咦，你怎麼還沒睡？
n12d N [台灣腔][gentle][casual] 你問我怎麼知道得這麼清楚？
n12e N [台灣腔][gentle][proud] 因為他們的名字，都是我取的啊。
n12f N [台灣腔][gentle][sad] 現在的豬都自己開店了，我這邊有點缺貨。
n12g N [台灣腔][gentle][friendly] 來，手舉高。
n12h N [台灣腔][gentle][satisfied] 嗯，不錯喔，最近有長肉。
n12i N [台灣腔][gentle][quietly] 晚安。

x1 P [台灣腔][laughing] 不要捏我啦！
x2 P [台灣腔][annoyed] 我最近有瘦好不好。
x3 S [台灣腔][annoyed] 不要拉，我會變長！
x4 O [台灣腔][scared] 不要讓我滾下去！
x5 F [台灣腔][annoyed] 你害我掉毛了。
x6 K [台灣腔][deadpan] 幹嘛。
x7 M [台灣腔][tired] 你有沒有吃飽？
x8 H [台灣腔][annoyed] 看什麼看？
x9 W [台灣腔][annoyed] 不要碰我的鬍子，會掉。
x10 W [台灣腔][panicked] 你什麼都沒看到。
x11 C [台灣腔][annoyed] 我只是一顆高麗菜。
x12 E [台灣腔][curious] 你是我爸爸嗎？
x13 A [台灣腔][proud] 我那天賣到完售。
x14 S [台灣腔][excited] 老闆，我要加辣！
`.trim().split('\n').filter(Boolean).map((l) => {
  const m = l.match(/^(\S+) (\w) ((?:\[[^\]]*\])+) (.+)$/)
  if (!m) throw Error('line? ' + l)
  return { id: m[1], who: m[2], tags: m[3], text: m[4] }
})
if (new Set(SCRIPT.map((l) => l.id)).size !== SCRIPT.length) throw Error('an id is used twice')
