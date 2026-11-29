import makeup from '../../assets/demo-products/korean-makeup.jpg'
import photoBook from '../../assets/demo-products/photo-book.jpg'
import collectibleCards from '../../assets/demo-products/collectible-cards.jpg'
import embroideredPatches from '../../assets/demo-products/embroidered-patches.jpg'
import concertLightStick from '../../assets/demo-products/concert-light-stick.jpg'
import starLightWand from '../../assets/demo-products/star-light-wand.jpg'

export const demoProductImages: Readonly<Record<string, string>> = {
  'gb001:lip-tint': makeup,
  'gb001:blush': makeup,
  'gb001:eye-palette': makeup,
  'gb002:photo-book': photoBook,
  'gb002:pvc-set': collectibleCards,
  'gb002:patch-set': embroideredPatches,
  'gb003:light-stick': concertLightStick,
  'gb003:mini-light': starLightWand,
  'gb010:trading-cards': collectibleCards,
}
