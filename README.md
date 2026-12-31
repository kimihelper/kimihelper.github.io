# 旅刻 ROAMO

一個純前端旅遊照片合成 App。去背、光色匹配、人物配置、接觸陰影及 JPG 輸出全部在使用者的瀏覽器完成；原圖、去背圖與成果不會上傳或保存。

公開網站：**https://kimihelper.github.io/**

## 核心流程

1. 上傳 JPG／PNG／WebP（最大 12 MB），拖放照片，或使用內建範例照片。
2. IMG.LY ISNet 高精度模型在瀏覽器執行去背；首次會下載模型並由瀏覽器快取。
3. 從 12 個精選景點選擇背景：巴黎、京都、聖托里尼、策馬特、羅馬、紐約、冰島、威尼斯、倫敦、布拉格、峇里島及東京；每個景點提供日間、黃昏、夜晚三張背景照。
4. App 自動分析原圖的亮度與色溫，判斷照片拍攝於日間、黃昏或夜晚，並匹配相應時段的景點照（例如原圖是夜晚，就用夜晚的景點照）；亦可手動切換時段。
5. 人物維持在原圖中的水平與垂直位置，可用滑桿圍繞原位置微調水平、大小、亮度及色溫。
6. 以 Canvas 合成 1440 × 1800 JPG，拖曳前後比較、檢視去背主體並下載成果。

## 公開靜態版部署

GitHub Pages 直接托管倉庫根目錄的 `index.html`、`static/`、`manifest.webmanifest` 及 `sw.js`，**不需要 GitHub Actions 或建置步驟**。

- 公開首頁使用原生 JavaScript（`static/app.js`），啟動時不需要 React、Babel 或 esm.sh；外部 React／Babel CDN 受阻不會造成空白頁。
- 只有開始去背時，才由公開 CDN 載入 IMG.LY 及 ONNX Runtime。
- 景點照片來自 Unsplash 與 Wikimedia Commons；背景合成使用 images.weserv.nl 的圖片轉換路徑，並保留來源站重試備援。景點圖片無法載入時，介面與文字仍可使用。
- Service Worker 對同網域檔案使用 network-first，對模型及景點圖片使用快取；更新時只清理舊的 ROAMO 快取，不清除模型快取。
- 不需要照片合成 API、資料庫或伺服器端程式，也不會把使用者照片傳給上述圖片 CDN。

## Vite 原始碼開發

倉庫同時保留 React／TypeScript 版本；其景點與範例素材會在建置時內嵌。

```sh
npm install
npm run check
npm run dev
npm run build
npm run preview
```

開發伺服器使用 3000 連接埠；正式建置輸出至 `dist`。型別檢查排除未使用的後端與 UI 模板，實際 App 使用的 Dialog 仍會納入檢查。

## 技術

React、TypeScript、Vite、Canvas、IMG.LY Background Removal、ONNX Runtime、PWA、GitHub Pages。

## 素材與授權

景點與範例照片來自 Unsplash 及 Wikimedia Commons（各圖作者與 CC 授權逐一記錄於 `CREDITS.md`）。IMG.LY Background Removal 使用其專案所列 AGPL 授權；其他第三方授權見套件隨附文件。
