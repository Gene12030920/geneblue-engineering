# GeneBlue Engineering｜工程計算工具箱

繁體中文的工程單位換算、材料估算與 RC 數量學習工作台。採用原生 HTML、CSS 和 JavaScript ES Modules。運算在使用者的瀏覽器內執行。訪客的收藏與紀錄留在目前的瀏覽器。登入後可將收藏和已儲存的計算紀錄同步到同一帳號。

## 本機執行

在專案目錄執行下列任一指令，瀏覽 `http://localhost:3000/`。第一個指令使用 Python 3，第二個需要 Node.js 和 Python 3。

```sh
python3 -m http.server 3000 --bind 127.0.0.1
npm start
```

從 HTTP 伺服器開啟可載入 ES Modules。本機 localhost 與上線後的 HTTPS 均可安裝 Service Worker。

## 部署 GitHub Pages

1. 將本專案的檔案和資料夾放到 GitHub 儲存庫的 `main` 根目錄。保留 `index.html` 和 `.nojekyll`，可省略 `node_modules/`。
2. 進入儲存庫的 **Settings → Pages**。在 **Build and deployment** 選 **Deploy from a branch**，指定 **main → / (root)**，再按 **Save**。若使用 `/docs`，將本專案內容放入該資料夾並選 **main → /docs**。
3. 等待 Pages 部署完成後，使用 Pages 畫面提供的 HTTPS 網址。專案型網址通常為 `https://帳號.github.io/儲存庫名稱/`。應用程式以相對路徑和 URL hash 提供工具頁，重新載入子目錄中的工具頁無須伺服器重寫規則。
4. 首次上線後開啟首頁，等待側欄顯示「可離線使用」，或在個人設定查看快取狀態。Chrome、Edge 可使用瀏覽器的安裝功能。iPhone、iPad 可從 Safari 分享選單選擇「加入主畫面」。

## 功能

- 12 種基本單位類別、雙向輸入、即時多單位結果、顯示單位設定，以及可在本機解析的四則算式。
- 玻璃分層重量、四種計價比較、費用分項、Excel 貼上及批次加總。鋼筋批次及反推、鋼板重量、混凝土強度與單價比較。
- CAD 比例、坡度、高程、樓層高差、管徑、材料密度、材料才數、磁磚和土方估算。
- RC 柱、梁、樓板、牆的快速計算、SVG 圖層與數值代入過程。
- 收藏、最近使用、手動儲存紀錄、複製結果或算式、CSV、瀏覽器列印／另存 PDF、JSON 備份與還原。

## 新增工程計算器

1. 在 `calculators/` 新增純函式，接收由表單提供的資料，回傳 `{ values, detail, diagram? }`。`values` 是 `[項目, 數值, 單位]` 三欄陣列，`detail` 是計算過程文字陣列。
2. 在 `scripts/registry.js` 的 `toolsList` 註冊識別碼、分類、工具名稱、圖示、說明、搜尋別名、欄位和 `calculate`。首頁分類工具數、分類頁、搜尋、收藏與紀錄共用此註冊表。
3. 可重用 `calculators/math.js` 的輸入驗證，將顯示格式留給介面。新增相關測試，並將新模組的相對路徑加到 `service-worker.js`。
4. 圖解的回傳資料可由 `components/diagrams.js` 描繪。需要新圖層時，在 `components/` 擴充繪圖，不把圖形狀態放入工程公式。

## 資料維護

`data/units.js` 儲存換算係數。台尺取 `10/33 m`，面積才為一平方台尺，坪為 36 才。玻璃的 30 cm 簡算模式是獨立的報價選項。

`data/materials.js` 定義材料適用條件、密度、管徑及鋼筋規格。鋼筋 D10–D57 公稱資料依「竹節鋼筋 尺度規範」的 CNS 欄整理，原表截面積由 cm² 轉為 mm²。標準頁列出 CNS 560 A2006 的 2018-04-12 修訂與 2024-01-03 確認日期。 [CNS 560 標準詳情](https://www.cnsonline.com.tw/?node=detail&generalno=560&locale=zh_TW) · [東和鋼鐵型錄 1150730](https://www.tunghosteel.com/Files/papp/400/%e9%8b%bc%e7%ad%8b%e5%9e%8b%e9%8c%84_1150730.pdf)

管徑表的碳鋼與不鏽鋼外徑依 ASME 系列對照，公稱英寸及 DN 供查閱。材料密度採工作估算參考值，未能確認來源的項目已在介面標示「來源待查證」。工程用密度應依材料規格或試驗值更新。 [ASME B36.10](https://www.asme.org/codes-standards/find-codes-standards/b36-10m-welded-seamless-wrought-steel-pipe) · [ASME B36.19](https://www.asme.org/codes-standards/find-codes-standards/b36-19m-stainless-steel-pipe)

柱梁版牆採矩形構件與使用者指定的扣除。台尺才數、損耗、圖面比例、開口邊模與材料進位條件請按個案核對。工程結算以圖說、契約及適用規範為準。

## 測試

公式測試使用 Node.js 內建測試框架，無須安裝套件。

```sh
npm test
```

瀏覽器測試需安裝 Playwright Core，並使用現有的 Chromium 或 Chrome。預設路徑為 `/usr/bin/chromium`，可用 `CHROMIUM_PATH` 指定其他執行檔。本機先啟動應用程式，再在另一個終端執行測試。可用 `TEST_URL` 指向子目錄部署測試。

```sh
npm ci
npm run test:browser
```

測試涵蓋題列 14 個指定算例、進位、極值、除零、開口扣除、批次與資料還原。瀏覽器檢查 360、390、768、1366、1920 px 的主要畫面、輸入模式及實際互動，以 Chromium 模擬尺寸。

## 更新離線快取

修改靜態資產後，提升 `service-worker.js` 的 `CACHE` 版號。新增或移除要在離線時使用的檔案時，同步更新 `ASSETS`。部署後以連線方式重載，等新 Service Worker 生效，再測試離線重載。更換快取不會清除 LocalStorage 紀錄。

## 備份及還原

從「個人設定」選「匯出 JSON」。備份包含收藏、最近使用、顯示偏好及使用者儲存的計算紀錄。在另一個瀏覽器或裝置開啟同一工具箱後，選「匯入 JSON」並確認還原，該瀏覽器的現有資料會被替換。清除瀏覽器網站資料會清除個人紀錄。

## 啟用 Google 登入與同步

訪客可使用所有工具，並在目前的瀏覽器保存資料。啟用登入後，不同 Google 帳號各自擁有獨立的收藏與計算紀錄。登入使用者可在個人設定手動合併訪客資料。外觀、顯示精度及最近使用仍由目前的裝置管理。

1. 在 Firebase Console 選擇或建立你擁有的專案，新增 **Web App**。
2. 在 **Authentication → Sign-in method** 啟用 **Google**，並從 **Authentication → Settings → Authorized domains** 加入 `gene12030920.github.io`。如需本機測試，加入 `localhost`。
3. 建立 **Cloud Firestore**，使用正式模式，將專案內的 [firestore.rules](firestore.rules) 貼到 **Firestore Database → Rules** 並發布。規則以登入的 UID 限制讀寫範圍。Firebase CLI 使用者也可執行 `firebase deploy --only firestore:rules --project 你的專案ID`。
4. 將 **Project settings → Your apps → SDK setup and configuration → Config** 的 Web App 設定填到 `scripts/firebase-config.js` 的 `firebaseConfig`。只需要前端設定，包括 `apiKey`、`authDomain`、`projectId` 與 `appId`。請勿把服務帳戶金鑰或 Google OAuth client secret 放到原始碼。
5. 提升 Service Worker 快取版號後推送至 `main`。等 GitHub Pages 部署完畢，在兩個視窗使用同一帳號驗證同步，再用不同帳號驗證資料隔離。

帳號資料在瀏覽器有依帳號區隔的快取。登出會切回訪客資料。若使用共用電腦且想移除本機快取，可登出後清除這個網站的資料。
