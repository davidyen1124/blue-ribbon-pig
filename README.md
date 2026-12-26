# 藍帶豬排 · Blue Ribbon Pig

**[▶ Open the book: davidyen1124.github.io/blue-ribbon-pig](https://davidyen1124.github.io/blue-ribbon-pig/)** (sound
on, children in another room)

![A closed blue storybook on a scarred chopping block, next to a cleaver. A small pig looks out through a hole in the cover.](docs/readme/cover.jpg)

A 3D pop-up picture book in Taiwanese Mandarin about 阿排 (Pai), a piglet with one dream: to work in a big hotel
kitchen, like his grandfather. His grandfather did get into the big hotel kitchen.

It helps to know that 藍帶 means "blue ribbon", as in Le Cordon Bleu, the cooking school. It also helps to know that
藍帶豬排 is a breaded pork cutlet stuffed with ham and cheese. Everyone in the book knows this except the pig.

A very gentle man reads it to you at bedtime. He knows the family well. He named all the children: 香腸 (Sausage),
貢丸 (Pork Ball), 肉鬆 (Pork Floss) and 豬血糕 (Pork Blood Cake). He comes by every month to measure their waists.

## The story so far

| Page | What happens | What somebody says about it |
| --- | --- | --- |
| 1 | The children are introduced and measured. Everybody has gained three centimetres. | 「翻頁的時候喔，如果有聽到慘叫……不要理他們喔。」 (If you hear screaming when you turn the page, just ignore them.) |
| 2 | Grandpa comes home from the hotel, under a silver lid. He got 4.8 stars. | 「哇，阿公曬得好黑喔！」 (Wow, Grandpa, what a tan!) |
| 3 | Pai fries his first egg. A hen comes in, looking for her son. | 「那個……你要加胡椒嗎？」 (Um… would you like pepper with that?) |
| 4 | He gets into cooking school. The letter says: don't eat for three days, and bathe in salt. | 「他泡了三天，有夠入味。」 (He soaked for three days. Very well seasoned.) |
| 5 | The principal is a wolf with a kind face and a rubber stamp. | 「歡迎歡迎，食材！沒有啦，我是說同學。」 (Welcome, ingredients! I mean, students.) |
| 6 | First class: know your ingredients. The principal's drool reaches the third row. | 「救命啊！我、我不會游泳啊！」 (Help, I can't swim! — a cabbage) |
| 7 | Second class: relax. A flour facial, an egg bath, a breadcrumb scrub. | 「免錢啦。你就是學費啊。」 (No charge. You are the tuition.) |
| 8 | The final exam is a hot spring at 180 °C. Pai finally thinks about the title of the book. | 「你還在看什麼，翻頁啊！」 (What are you still looking at? Turn the page!) |
| 9 | You turned the page. The wolf was standing on it. | 「我怎麼變這麼扁？」 (How did I get this flat?) |
| 10, 11 | The recipe works on wolves too. | 「皮很脆，肉有點柴。」 (Crispy skin. The meat's a bit dry.) |
| 12 | Good night. There is one way out, and it is a button that says 「關書」 (close the book). | We don't talk about page 12. |

| Three days in the bath | Turn the page, quickly | Follow the recipe |
| --- | --- | --- |
| ![Pai soaks in a wooden tub that has turned brown with soy sauce. His mother thinks she has seen this step somewhere before.](docs/readme/bath.jpg) | ![The wolf leaps over a wok of boiling oil with a knife and a fork while Pai, covered in breadcrumbs, shouts at the reader](docs/readme/turn.jpg) | ![The wolf sits in the hot oil, golden on both sides, and has to admit it feels nice](docs/readme/recipe.jpg) |

## How to read it

- When a page is finished, drag the paper, press 「翻頁」, or use ← and →. You can't skip ahead. The pigs couldn't either. The page is real 3D cardboard. Whatever is standing on it gets folded.
- Things with a paper tag want something done to them: pour the soy sauce, stamp the pig, crack the egg, pump up the wolf.
- Poke anybody. They have opinions. (「我最近有瘦好不好。」 I *have* lost weight lately, thank you.)
- The speaker button turns the sound off. The screaming continues, quietly, in your head.

## House rules

- No blood, no knives going in. Everything dark happens in what people say.
- If you hear screaming, see page 1.
- If the narrator asks you to raise your arms, that is not part of the story.

## Run it

```sh
npm ci
npm run dev       # http://127.0.0.1:5360
npm run check     # types, and that every line, sound, letter and picture in the script is really there
npm run build
npm run preview   # http://127.0.0.1:5361
```

Pushing `main` publishes the book to GitHub Pages.

More: [development notes](docs/DEVELOPMENT.md) · [the design](docs/DESIGN.md) · [the whole script](tools/lines.mjs) ·
[sound sources](public/audio/s/SOURCES.md) · [licences](public/licenses.txt)

*No pigs were harmed in the making of this book. The butcher next door is out of stock. If you know anyone, he says to
have them raise their arms.*
