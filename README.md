# 藍帶豬排

[翻開立體書](https://blue-ribbon-pig.vercel.app/)

「聽故事」會跟著國語旁白自動翻頁。「自己讀」可以用左右方向鍵、拖曳書頁或點選下方的圓點翻頁。拖動當頁的金色長點可調整旁白進度。輕點角色可重演本頁，輕點一句文字可從該句開始看。朗讀時，金色底線會跟著旁白移動。點下方第一個圓點回到封面。

## 製作

- 故事共十頁。阿排就讀的 CIA 指美國烹飪學院。藍帶考試、校長和故事情節皆為虛構。
- `public/book.js` 收錄繁體中文正文、插圖描述與旁白時間點。每個時間點以秒為單位，最後一個是錄音終點。
- `public/audio/book.mp3` 是預錄的 ElevenLabs 旁白。每段開頭留有 0.9 秒供翻頁使用。網站不需要 API 金鑰。錄音稿見 `production/narration.json`，部分字詞另用簡體字提示發音。
- `public/page-turn.js` 以 Canvas 呈現書頁彎曲、光影與透視。`public/theatre.js` 管理紙偶、道具、場景與摺疊動畫。系統開啟減少動態效果時，直接切換到新頁。
- `public/scenes.js` 定義四十句旁白的時間和每一幕的動作。`public/players.js` 控制紙偶換姿勢和道具移動，`public/accents.js` 負責麵包粉、星光和愛心。`public/players` 裡的圖檔依頁碼排列，0 是封面，11 到 15 是道具和補充動作。生成提示收錄在 `production/acting-prompts.json`。
- `production/pop-up-prompts.json` 收錄內建 Image Gen 的插圖提示。立體書素材在 `public/paper`。初版插圖和音樂封存在 `production/first-edition`，不會發布到網站。
- 內嵌字型使用霞鶩文楷 TC 與馬善政毛筆楷書的子集，授權文件在 `public/fonts`。加入新文字時請一併檢查字型涵蓋範圍。

## 發布

這是靜態網站。Vercel 直接發布 `public`，不需要安裝套件或建置。預覽時請使用支援 HTTP Range 的靜態伺服器，讓瀏覽器能隨時跳到指定頁的錄音位置。
