const unsplash = (id, width, quality = 86) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=${quality}`

const destination = (id, city, name, country, region, coordinates, photo, description, lightLabel, temperature, brightness, saturation) => ({
  id, city, name, country, region, coordinates, description, lightLabel, temperature, brightness, saturation,
  image: unsplash(photo, 1600),
  thumbnail: unsplash(photo, 520, 76),
})

export const DESTINATIONS = [
  destination('paris', '巴黎', '艾菲爾鐵塔', '法國', '歐洲', '48.8584° N, 2.2945° E', 'photo-1502602898657-3e91760cbb34', '在暖橘色的晚霞裡，收藏巴黎的浪漫。', '霞光・暖金', 10, 1.02, 1.04),
  destination('kyoto', '京都', '八坂塔・京都老街', '日本', '亞洲', '35.0037° N, 135.7788° E', 'photo-1493976040374-85c8e12f0c0e', '走進京都老街，讓柔和陽光落在肩上。', '秋陽・柔和', 6, 1.03, 1.05),
  destination('santorini', '聖托里尼', '伊亞藍白山城', '希臘', '歐洲', '36.4618° N, 25.3753° E', 'photo-1570077188670-e3a8d69ac5ff', '藍與白之間，留住愛琴海的晴朗。', '日光・明亮', 3, 1.08, 1.03),
  destination('swiss', '策馬特', '阿爾卑斯山', '瑞士', '歐洲', '45.9763° N, 7.6586° E', 'photo-1506905925346-21bda4d32df4', '在雪山與雲影間，拍一張清透的旅人照。', '雪光・清冷', -9, 1.04, 0.96),
  destination('rome', '羅馬', '羅馬競技場', '義大利', '歐洲', '41.8902° N, 12.4922° E', 'photo-1552832230-c0197dd311b5', '走過千年石拱，讓夕陽照亮旅人的輪廓。', '夕陽・金橙', 8, 1.03, 1.04),
  destination('newyork', '紐約', '曼哈頓天際線', '美國', '美洲', '40.7580° N, 73.9855° W', 'photo-1485871981521-5b1fd3805eee', '在城市光影之間，成為旅程電影的主角。', '城市・電影感', -5, 0.98, 1.10),
]
