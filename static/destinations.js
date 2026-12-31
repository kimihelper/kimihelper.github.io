// 背景照片來源：Unsplash（images.unsplash.com）及 Wikimedia Commons（CC 授權，作者與授權條款詳見 CREDITS.md）
const unsplash = (id, width, quality = 86) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=${quality}`
const commons = (file, width) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=${width}`
// 縮圖一律經 images.weserv.nl 載入（自帶快取與多路徑備援），原圖則由合成流程的 fetchRemoteImage 代理
const commonsThumb = (file, width) => `https://images.weserv.nl/?url=${encodeURIComponent(`https://commons.wikimedia.org/wiki/Special:FilePath/${file}?width=${width * 3}`)}&w=${width}&output=webp`

export const TIME_SLOTS = [
  { id: 'day', label: '日間' },
  { id: 'sunset', label: '黃昏' },
  { id: 'night', label: '夜晚' },
]

const variant = (source, lightLabel, temperature, brightness, saturation) => ({
  ...source, lightLabel, temperature, brightness, saturation,
})
const u = (id) => ({ image: unsplash(id, 1600), thumbnail: unsplash(id, 520, 76) })
const c = (file) => ({ image: commons(file, 1920), thumbnail: commonsThumb(file, 520) })

const destination = (id, city, name, country, region, coordinates, description, variants) => ({
  id, city, name, country, region, coordinates, description, variants,
})

export const DESTINATIONS = [
  destination('paris', '巴黎', '艾菲爾鐵塔', '法國', '歐洲', '48.8584° N, 2.2945° E', '在暖橘色的晚霞裡，收藏巴黎的浪漫。', {
    day: variant(u('photo-1511739001486-6bfe10ce785f'), '日光・清透', 4, 1.06, 1.03),
    sunset: variant(u('photo-1502602898657-3e91760cbb34'), '霞光・暖金', 20, 1.0, 1.05),
    night: variant(u('photo-1499856871958-5b9627545d1a'), '夜色・燈火', -6, 0.78, 1.0),
  }),
  destination('kyoto', '京都', '八坂塔・京都老街', '日本', '亞洲', '35.0037° N, 135.7788° E', '走進京都老街，讓柔和陽光落在肩上。', {
    day: variant(u('photo-1493976040374-85c8e12f0c0e'), '秋陽・柔和', 6, 1.03, 1.05),
    sunset: variant(u('photo-1545569341-9eb8b30979d9'), '暮霞・緋紅', 18, 1.0, 1.05),
    night: variant(u('photo-1528360983277-13d401cdc186'), '夜巷・暖燈', 4, 0.76, 1.02),
  }),
  destination('santorini', '聖托里尼', '伊亞藍白山城', '希臘', '歐洲', '36.4618° N, 25.3753° E', '藍與白之間，留住愛琴海的晴朗。', {
    day: variant(u('photo-1570077188670-e3a8d69ac5ff'), '日光・明亮', 3, 1.08, 1.03),
    sunset: variant(c('Oia, Santorini HDR sunset.jpg'), '金夕・橙海', 22, 0.98, 1.06),
    night: variant(c('1041 Three domes of Oia in Santorini at night Photo by Giles Laurent.jpg'), '夜色・藍調', -10, 0.76, 0.98),
  }),
  destination('swiss', '策馬特', '阿爾卑斯山', '瑞士', '歐洲', '45.9763° N, 7.6586° E', '在雪山與雲影間，拍一張清透的旅人照。', {
    day: variant(c('Matterhorn, March 2019 (01).jpg'), '雪光・清冷', -9, 1.04, 0.96),
    sunset: variant(u('photo-1506905925346-21bda4d32df4'), '暮光・金頂', 16, 1.0, 1.02),
    night: variant(u('photo-1519681393784-d120267933ba'), '星夜・銀河', -12, 0.72, 0.95),
  }),
  destination('rome', '羅馬', '羅馬競技場', '義大利', '歐洲', '41.8902° N, 12.4922° E', '走過千年石拱，讓夕陽照亮旅人的輪廓。', {
    day: variant(u('photo-1552832230-c0197dd311b5'), '日光・石金', 5, 1.04, 1.03),
    sunset: variant(c('Colosseum at sunset-Rome.JPG'), '夕陽・金橙', 22, 1.0, 1.05),
    night: variant(c('Rom (IT), Kolosseum -- 2024 -- 0610.jpg'), '夜色・拱影', -6, 0.78, 1.0),
  }),
  destination('newyork', '紐約', '曼哈頓天際線', '美國', '美洲', '40.7580° N, 73.9855° W', '在城市光影之間，成為旅程電影的主角。', {
    day: variant(u('photo-1514565131-fce0801e5785'), '日光・都市', 0, 1.02, 1.06),
    sunset: variant(u('photo-1485871981521-5b1fd3805eee'), '城市・電影感', -5, 0.98, 1.1),
    night: variant(u('photo-1496588152823-86ff7695e68f'), '夜色・霓虹', -4, 0.78, 1.04),
  }),
  destination('iceland', '冰島', '峽谷・瀑布・極光', '冰島', '歐洲', '63.5310° N, 19.5115° W', '在瀑布水霧與極光之下，收藏世界的邊境。', {
    day: variant(u('photo-1504893524553-b855bce32c67'), '峽谷・清冽', -4, 1.03, 1.0),
    sunset: variant(u('photo-1476610182048-b716b8518aae'), '夕瀑・金霧', 18, 1.0, 1.04),
    night: variant(u('photo-1531366936337-7c912a4589a7'), '極光・夜幕', -8, 0.76, 1.06),
  }),
  destination('venice', '威尼斯', '里亞托橋・大運河', '義大利', '歐洲', '45.4380° N, 12.3358° E', '讓貢多拉划過水巷，把倒影留在身後。', {
    day: variant(u('photo-1523906834658-6e24ef2386f9'), '水光・明艷', 4, 1.05, 1.04),
    sunset: variant(u('photo-1514890547357-a9ee288728e0'), '暮河・暖金', 20, 1.0, 1.05),
    night: variant(c('Rialto Bridge at night2.jpg'), '夜色・橋影', -6, 0.76, 1.0),
  }),
  destination('london', '倫敦', '塔橋・泰晤士河', '英國', '歐洲', '51.5055° N, 0.0754° W', '沿著泰晤士河，把倫敦的雲與燈火收入相片。', {
    day: variant(u('photo-1513635269975-59663e0ac1ad'), '河岸・微光', 2, 1.02, 1.0),
    sunset: variant(c('London Thames Sunset panorama - Feb 2008.jpg'), '霞光・粉金', 20, 0.99, 1.05),
    night: variant(c('Tower Bridge by night from London Bridge 2013.JPG'), '夜色・塔橋', -6, 0.74, 1.02),
  }),
  destination('prague', '布拉格', '查理大橋・百塔之城', '捷克', '歐洲', '50.0865° N, 14.4114° E', '在百塔之城的石橋上，聽伏爾塔瓦河流過。', {
    day: variant(u('photo-1541849546-216549ae216d'), '百塔・暖陽', 8, 1.03, 1.04),
    sunset: variant(c('Charles Bridge at sunset.jpg'), '暮霞・粉紫', 16, 0.99, 1.03),
    night: variant(u('photo-1592906209472-a36b1f3782ef'), '夜色・古堡', -4, 0.78, 1.0),
  }),
  destination('bali', '峇里島', '海神廟・天空之門', '印尼', '亞洲', '8.6212° S, 115.0868° E', '在海神廟的浪聲裡，把熱帶的光披在肩上。', {
    day: variant(u('photo-1537996194471-e657df975ab4'), '廟影・清潭', 4, 1.05, 1.04),
    sunset: variant(c('Tanah-Lot Bali Indonesia Pura-Tanah-Lot-01.jpg'), '海廟・金夕', 22, 0.99, 1.06),
    night: variant(c('Bali Tamblingan Lake Milky Way.jpg'), '星空・銀河', -12, 0.72, 0.96),
  }),
  destination('tokyo', '東京', '東京鐵塔・澀谷', '日本', '亞洲', '35.6586° N, 139.7454° E', '從鐵塔到澀谷霓虹，走進不眠的城市。', {
    day: variant(c('Tokyo Tower during daytime.jpg'), '日光・鐵塔', 3, 1.04, 1.03),
    sunset: variant(u('photo-1533050487297-09b450131914'), '暮巷・燈籠', 12, 0.88, 1.04),
    night: variant(u('photo-1540959733332-eab4deabeeaf'), '霓虹・夜色', -4, 0.8, 1.06),
  }),
]
