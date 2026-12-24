# 藍帶豬排

[翻開立體書](https://davidyen1124.github.io/blue-ribbon-pig/)

「聽故事」會跟著國語旁白和配樂自動翻頁。「自己讀」只播放配樂，點音符可暫停或繼續。用左右方向鍵、拖曳書頁或點選下方的圓點翻頁。拖動當頁的金色長點可調整旁白進度。輕點角色可重演本頁，輕點一句文字可從該句開始看。朗讀時，金色底線會跟著旁白移動。點下方第一個圓點回到封面並停止播放。

第十頁的旁白結束後，會自動翻到阿排和媽媽一起吃早餐的「完」字頁。自己讀時，從第十頁再翻一頁即可看到結尾。點「再聽一次」或「再讀一次」會依原來的模式從第一頁重播。

## 製作

- 故事共十頁。阿排就讀的 CIA 指美國烹飪學院。藍帶考試、校長和故事情節皆為虛構。
- `public/book.js` 收錄繁體中文正文、插圖描述與旁白時間點。每個時間點以秒為單位，最後一個是錄音終點。
- `public/audio/book.mp3` 是國語旁白，使用 ElevenLabs 的 Eleven v4 模型與 Jessica 聲線合成。每段開頭留有 0.9 秒供翻頁使用。網站不需要 API 金鑰。
- 《兩個人的早餐》是為繪本寫的三拍子爵士曲。鋼琴、撥奏低音提琴與鐵琴的取樣出處見 [樂器錄音與授權](public/audio/credits.txt)。`public/audio/breakfast.mp3` 是純音樂版，`public/audio/story.mp3` 已混入旁白。兩者長度都是 127.6 秒。第 120.57 秒翻到「完」，配樂在母子碰杯時收尾。
- 重新製作配樂時，先備妥 C++17、pkg-config、libsndfile、FFmpeg 和 LiveRoom 樂器取樣庫。在專案根目錄執行 `sh production/music/render.sh ../AfterHoursBeats/LiveRoom/bank`。如需指定 WAV 工作目錄，可在指令末尾加上路徑。樂譜與翻頁秒數在 `production/music/breakfast.cpp`。更新旁白時也要對照 `public/book.js` 的時間點，並調整混音指令裡的結尾時間。
- 點選播放時，網頁使用原生音訊元件，並在支援的瀏覽器將 `navigator.audioSession.type` 設為 `playback`。旁白、音樂和動畫共用同一條時間軸。測試 iPhone 靜音模式時，請用實機開啟靜音模式、保留媒體音量，分別測試「聽故事」和「自己讀」。
- `production/narration.json` 收錄繁體中文錄音稿與表演提示。錄音時依 `pronunciation_hints` 用同音字引導「特務」、「繫上」和「起司」的讀音，書頁保留原字。
- `public/page-turn.js` 以 Canvas 呈現書頁彎曲、光影與透視。`public/theatre.js` 管理紙偶、道具、場景與摺疊動畫。系統開啟減少動態效果時，直接切換到新頁。
- `public/scenes.js` 的 `linesAt` 記錄各句在當頁的起始秒數，含翻頁時間。`actionBeats` 將頁首、四句旁白和頁尾對應到紙偶的動作時間。`public/players.js` 控制紙偶換姿勢和道具移動，`public/accents.js` 負責麵包粉、星光和愛心。`public/players` 裡的圖檔依頁碼排列，0 是封面，11 到 15 是道具和補充動作。生成提示收錄在 `production/acting-prompts.json`。
- `production/pop-up-prompts.json` 收錄內建 Image Gen 的插圖提示。立體書素材在 `public/paper`。初版插圖和音樂封存在 `production/first-edition`，不會發布到網站。
- 內嵌字型使用霞鶩文楷 TC 與馬善政毛筆楷書的子集，授權文件在 `public/fonts`。結尾插圖為 `public/paper/cheers.webp`，`public/art/end.svg` 的「完」字取自馬善政毛筆楷書。加入新文字時請一併檢查字型涵蓋範圍。

## 發布

這是靜態網站，不需要安裝套件或建置。推送到 `main` 後，GitHub Actions 會把 `public` 發布到 GitHub Pages，設定在 `.github/workflows/deploy.yml`。預覽時請使用支援 HTTP Range 的靜態伺服器，讓瀏覽器能隨時跳到指定頁的錄音位置。
