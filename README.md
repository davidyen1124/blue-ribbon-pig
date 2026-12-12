# 藍帶豬排

[閱讀繪本](https://blue-ribbon-pig.vercel.app/)

「聽故事」會依照國語旁白自動翻頁。「自己讀」可以用左右方向鍵、滑動或下方的圓點翻頁。點左上角的小豬回到封面。音符按鈕可以獨立開關配樂。

## 製作

- 故事共十頁。阿排就讀的 CIA 指美國烹飪學院。藍帶考試、校長和故事情節皆為虛構。
- `public/book.js` 收錄繁體中文正文、插圖描述與旁白時間點。每個時間點以秒為單位，最後一個是錄音終點。
- `public/audio/story.mp3` 是已完成的 ElevenLabs 旁白。網站不需要 API 金鑰。錄音稿見 `production/narration.json`，部分字詞另用簡體字提示發音。
- `production/art-prompts.json` 收錄內建 Image Gen 的插圖提示。網站使用的插圖在 `public/art`。
- `production/waltz.mjs` 是原創配樂〈阿排的早餐圓舞曲〉。在專案根目錄執行 `node production/waltz.mjs` 可用 FFmpeg 重新輸出錄音。
- 內嵌字型使用霞鶩文楷 TC 與馬善政毛筆楷書的子集，授權文件在 `public/fonts`。加入新文字時請一併檢查字型涵蓋範圍。

## 發布

這是靜態網站。Vercel 直接發布 `public`，不需要安裝套件或建置。預覽時請使用支援 HTTP Range 的靜態伺服器，讓瀏覽器能隨時跳到指定頁的錄音位置。
