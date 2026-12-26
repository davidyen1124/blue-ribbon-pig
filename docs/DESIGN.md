# 藍帶豬排, second edition

A real 3D pop-up book. It lies on the chopping block of a pork stall at night. A gentle uncle reads it to you as a
bedtime story about 阿排, a piglet who wants to become a chef. Everybody else in the book can see what kind of recipe
this is. 阿排 can't.

**The joke that carries it:** the narrator is the butcher next door. He named the piglets (香腸, 貢丸, 肉鬆, 豬血糕),
he measures their waists, he misreads the story as a recipe. On the last page the camera leaves the book, the red stall
lamps come on, and he is out of stock. 「來，手舉高。」 He measures the reader too, and gives the reader a name: 控肉 (braised pork). The pigs
scream; the only way out is to shut the book on him.

**The rule that makes the page turn funny:** a pop-up book folds flat when you turn the page, and somebody is always
standing in it. Page 1 warns you about the screaming. On page 8 you use it: turning the page is how you flatten the wolf.

## Look
- Characters: sculpted, gouache and crayon, wobbling ink outline (Big Linda's look; bigger eyes).
- Sets: die-cut painted card with real thickness, on hinges. They spring up, wobble, and fold when the page closes.
- The stall around the book: photographed (Blender, Poly Haven, baked light). Drawn things in a real place.
- 藍帶 is a real blue ribbon: a sash with a gold rosette. The wolf wears it as headmaster; 阿排 wears it from page 11 on.
- The butcher's hand comes in from the real world at the book's real scale: huge. Nobody in the book thinks it strange.
- No blood, no knives going in. Everything dark happens in what people say.

## Sound
Voices: ElevenLabs v4, native Taiwanese library voices only. Every line has several takes: the accent is measured
against real speakers from Taiwan and the mainland, the acting is judged by ear (Astra). The words are written the way people
talk (啦, 喔, 欸, 齁), because bookish lines pull the voice back to a newsreader. Music: ACE-Step, local.
Effects: CC0 recordings from Freesound, every one heard by Astra; under 8/10 is replaced.

## The book (units: one page = 1 wide, 0.9 deep; 阿排 = 0.4 high)
Story text is a line of paper at the bottom of the screen; people speak in balloons that never move once shown.
One round button turns the page; dragging the paper does too, and ← →. All three work only when the page is finished (story
told, every tag pressed): until then there is no button, and an early try makes the waiting tag, or whoever is talking, jump.
Pages already read can be turned at once. On page 8 the button comes with the narrator's shout.
Each page has at least one thing only the reader can do, on a paper tag stuck to the thing itself.

| # | Page | What the reader does | What goes wrong |
|---|---|---|---|
| 0 | Closed book on the block, a snout sniffing through a hole in the cover | 打開 | it's a pig |
| 1 | 好名字 | 量腰圍 | everybody cheers for three more centimetres |
| 2 | 大飯店 | 掀開 the silver lid | Grandpa is very tanned. 4.8 stars |
| 3 | 第一顆蛋 | 打蛋, 甩鍋 | the egg recognises its mother |
| 4 | 錄取通知 | 鹽巴, 醬油, 青蔥 | he soaks for three days |
| 5 | 校長 | 蓋章 | passed (the meat inspection) |
| 6 | 認識食材 | tap the cuts on the blackboard | drool reaches the third row |
| 7 | 放鬆一下 | 敷臉, 泡澡, 去角質 | he is the tuition |
| 8 | 畢業考 | turn the page, quickly | he finally reads the title of the book |
| 9 | 薄片 | 開電風扇, 打氣 | the wolf hits the screen; then he is a balloon |
| 10 | 照食譜做 | 敷臉, 泡澡, 去角質, 下鍋 | the same recipe, the other way round |
| 11 | 新店開幕 | 翻面 | 4.9 stars. Grandpa lost |
| 12 | 晚安 | 手舉高, 關書 | you are the next delivery. Your name is 控肉 |

The script, with every line and its id, is `tools/lines.mjs`.

## Screens
| | Picture | Words |
|---|---|---|
| Phone upright (402×712) | the whole spread, stall above | paper line at the bottom, 3 lines at most |
| Phone sideways (874×340, 594×368) | whole spread, low camera | paper line over the front edge, 1–2 lines |
| Laptop, monitor | whole spread | paper line, centred, 1–2 lines |

The camera never comes closer than the whole open book, on any screen, and moves back while a page turns. It never follows the mouse (David, 12-25: dizzy).
