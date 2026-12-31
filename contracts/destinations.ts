import parisImage from '../src/assets/destinations/paris.webp'
import parisThumbnail from '../src/assets/destinations/paris-thumb.webp'
import kyotoImage from '../src/assets/destinations/kyoto.webp'
import kyotoThumbnail from '../src/assets/destinations/kyoto-thumb.webp'
import santoriniImage from '../src/assets/destinations/santorini.webp'
import santoriniThumbnail from '../src/assets/destinations/santorini-thumb.webp'
import swissImage from '../src/assets/destinations/swiss.webp'
import swissThumbnail from '../src/assets/destinations/swiss-thumb.webp'
import romeImage from '../src/assets/destinations/rome.webp'
import romeThumbnail from '../src/assets/destinations/rome-thumb.webp'
import newyorkImage from '../src/assets/destinations/newyork.webp'
import newyorkThumbnail from '../src/assets/destinations/newyork-thumb.webp'

export type Destination = {
  id: string
  city: string
  name: string
  country: string
  region: string
  coordinates: string
  image: string
  thumbnail: string
  description: string
  lightLabel: string
  temperature: number
  brightness: number
  saturation: number
  backgroundPosition: string
}

export const DESTINATIONS: Destination[] = [
  {
    id: 'paris', city: '巴黎', name: '艾菲爾鐵塔', country: '法國', region: '歐洲',
    coordinates: '48.8584° N, 2.2945° E', image: parisImage, thumbnail: parisThumbnail,
    description: '在暖橘色的晚霞裡，收藏巴黎的浪漫。', lightLabel: '霞光・暖金', temperature: 10, brightness: 1.02, saturation: 1.04, backgroundPosition: 'centre',
  },
  {
    id: 'kyoto', city: '京都', name: '清水寺', country: '日本', region: '亞洲',
    coordinates: '34.9949° N, 135.7850° E', image: kyotoImage, thumbnail: kyotoThumbnail,
    description: '走進層層紅葉，讓秋日陽光落在肩上。', lightLabel: '秋陽・柔和', temperature: 6, brightness: 1.03, saturation: 1.05, backgroundPosition: 'centre',
  },
  {
    id: 'santorini', city: '聖托里尼', name: '伊亞藍頂教堂', country: '希臘', region: '歐洲',
    coordinates: '36.4618° N, 25.3753° E', image: santoriniImage, thumbnail: santoriniThumbnail,
    description: '藍與白之間，留住愛琴海的晴朗。', lightLabel: '日光・明亮', temperature: 3, brightness: 1.08, saturation: 1.03, backgroundPosition: 'centre',
  },
  {
    id: 'swiss', city: '策馬特', name: '馬特洪峰', country: '瑞士', region: '歐洲',
    coordinates: '45.9763° N, 7.6586° E', image: swissImage, thumbnail: swissThumbnail,
    description: '在雪山與雲影間，拍一張清透的旅人照。', lightLabel: '雪光・清冷', temperature: -9, brightness: 1.04, saturation: 0.96, backgroundPosition: 'centre',
  },
  {
    id: 'rome', city: '羅馬', name: '羅馬競技場', country: '義大利', region: '歐洲',
    coordinates: '41.8902° N, 12.4922° E', image: romeImage, thumbnail: romeThumbnail,
    description: '走過千年石拱，讓夕陽照亮旅人的輪廓。', lightLabel: '夕陽・金橙', temperature: 8, brightness: 1.03, saturation: 1.04, backgroundPosition: 'centre',
  },
  {
    id: 'newyork', city: '紐約', name: '時代廣場', country: '美國', region: '美洲',
    coordinates: '40.7580° N, 73.9855° W', image: newyorkImage, thumbnail: newyorkThumbnail,
    description: '霓虹亮起之後，成為城市電影的主角。', lightLabel: '霓虹・電影感', temperature: -5, brightness: 0.98, saturation: 1.10, backgroundPosition: 'centre',
  },
]

export const DESTINATION_IDS = DESTINATIONS.map((item) => item.id) as [string, ...string[]]

export type ComposeSettings = {
  scale: number
  positionX: number
  light: number
  warmth: number
}
