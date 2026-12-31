# 旅刻 ROAMO

純前端旅遊照片合成 App。去背、調光、合成及 JPG 輸出全部在瀏覽器完成；原圖、去背圖與成果不會上傳或保存。

## 使用

上傳 JPG／PNG／WebP（最大 12 MB）或使用範例照片，選擇巴黎、京都、聖托里尼、策馬特、羅馬或紐約，再調整人物大小、水平位置、亮度及色溫。成果為 1440 × 1800 JPG，支援去背主體檢視、前後比較及下載。

## 開發與建置

```sh
npm install
npm run check
npm run dev
npm run build
npm run preview
```

正式建置輸出至 `dist/public`，不需要照片合成 API、資料庫或伺服器端程式。GitHub Actions 會建置並部署到 GitHub Pages；首次建置會復原並保存圖片素材。

## 技術與授權

React、TypeScript、Vite、Canvas、IMG.LY Background Removal、ONNX Runtime、PWA。圖片來源見 `CREDITS.md`；IMG.LY 專案標示 AGPL，商用部署前請確認授權需求。
