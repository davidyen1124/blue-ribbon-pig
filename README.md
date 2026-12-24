# 藍帶豬排 · Blue Ribbon Pig

**[▶ Open the book: davidyen1124.github.io/blue-ribbon-pig](https://davidyen1124.github.io/blue-ribbon-pig/)** (sound
on, breakfast not included)

![Pai, a pig in a chef's hat and a blue ribbon, smiles behind a plate of pork cutlet. Nobody has explained the cutlet to him.](docs/readme/cover.jpg)

A pop-up picture book about 阿排 (Pai), a small pig with one dream: to make his mother breakfast.

It helps to know that 藍帶 means "blue ribbon", as in Le Cordon Bleu, the cooking school. It also helps to know that
藍帶豬排 is a breaded pork cutlet stuffed with ham and cheese. The book is about both. The pig finds out last.

## The story so far

| Page | What happens | What somebody says about it |
| --- | --- | --- |
| 1 | A piglet is born. The whole family waits for the first cry. | 「請問，早餐幾點開始？」 (Excuse me, what time does breakfast start?) |
| 2 | Age three, first fried egg. He flips the pan. The egg is gone. It's on his head. | 「兒子，別低頭。媽去拿吐司。」 (Son, don't look down. Mom's getting the toast.) |
| 3 | Age 28. He has a job, rent to pay and two whiskers. | 「早餐啊。換我做給妳吃。」 (Breakfast. My turn to make it for you.) |
| 4 | He gets into the CIA. The Culinary Institute of America. He explains this to his father. | 「懂了。你對外都這樣說。」 (Got it. That's what you tell people.) |
| 5, 6 | The final exam: cook a breakfast the principal will never forget. The egg goes up again. This time Pai has toast ready, on the principal's head. | Nothing yet. He's wearing it. |
| 7 | A long silence. | 「四十年了，總算有人知道，我喜歡吃厚片。」 (Forty years, and finally somebody knows I like my toast thick.) |
| 8 | Pai spins for joy, three and a half times. The last half finds the butter. Then the ham. Then the cheese. Then the breadcrumbs. | 咻！ (Whoosh!) |
| 9 | You can see where this is going. He couldn't. | 「糟糕，我好像烤得太熟了。」 (Oh no. I think I'm overdone.) |
| 10 | He goes home and makes his mother breakfast. She hugs him first. | 「妳再抱下去，起司就要擠出來了！」 (Keep hugging and the cheese will come out!) |

| "I got into the CIA" | A breakfast he'll never forget | Overdone |
| --- | --- | --- |
| ![Pai phones his father, who is now certain his son is a spy](docs/readme/phone-call.jpg) | ![The principal wears a slice of toast and a fried egg on his head, and thinks about it](docs/readme/thick-toast.jpg) | ![Pai, breaded and golden, sits on a plate wearing his blue ribbon](docs/readme/cutlet.jpg) |

## How to read a pig

- **聽故事 (Tell me the story)** reads it to you in Mandarin and turns its own pages. Two minutes, no effort.
- **自己讀 (I'll read it myself)** leaves you alone with the band.
- Turn pages with ← →, by dragging the paper, or with the dots at the bottom.
- Tap a character and they'll do the whole thing again, egg included. Tap a sentence to start from there.

## What's in the breading

- **No framework, no build step, no packages.** It's a folder of files. The pig is the most complicated part.
- **Paper that bends.** Every page turn is drawn on a canvas, with the curl, the shadow and the light.
- **Its own jazz waltz**, 《兩個人的早餐》 (Breakfast for Two), for piano, plucked double bass and vibraphone. It was
  written to end on the clink of two breakfast glasses.

## Serve it at home

```sh
npx serve public
```

Any static server will do, as long as it supports HTTP range requests, so the narrator can jump to your page. Push to
`main` and GitHub Actions puts `public/` on GitHub Pages.

More: [production notes](docs/DEVELOPMENT.md) (繁體中文) · [instrument credits](public/audio/credits.txt)

*The exam, the principal and the ribbon are fictional. No pig was breaded by anyone but himself.*
