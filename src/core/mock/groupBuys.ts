import photocardPack from '../../assets/demo-products/photocard-pack.jpg'

export type GroupBuyStatus = '進行中' | '已截止' | '已下單' | '已完成' | '已取消'
export type DiscountType = 'percentage' | 'amount'
export type GroupBuyCategory = '美妝保養' | '服飾鞋包' | '潮流配件' | '隱眼日用' | '食品零食' | '生活雜貨' | '官方周邊' | '其他'
export const CATEGORY_OPTIONS: GroupBuyCategory[] = ['美妝保養', '服飾鞋包', '潮流配件', '隱眼日用', '食品零食', '生活雜貨', '官方周邊', '其他']

export interface GroupBuyProduct {
  id: string
  name: string
  originalPrice: number
  imageUrl?: string
  sourceUrl?: string
}

export interface ProductSelection {
  productId: string
  qty: number
}

export interface BuyerEntry {
  userId: string
  name: string
  items: Array<{ name: string; qty: number; productId?: string; originalPrice?: number }>
  confirmedAmount: number   // 選購品項原價小計
  joinedAt: Date
}

export interface GroupBuy {
  id: string
  title: string
  description?: string
  merchantName?: string
  products?: GroupBuyProduct[]
  sellerName: string
  sellerId: string
  sellerCompletedCount: number
  category: GroupBuyCategory[]
  goal?: string
  goalImageUrl?: string
  status: GroupBuyStatus
  discountType: DiscountType
  discountValue: number
  threshold: number
  currentAmount: number
  deadline: Date
  gift: string
  link?: string
  note?: string
  cancelReason?: string
  reopenDeadlines?: Date[]
  buyerCount: number
  buyers: BuyerEntry[]
  exitedUserIds: string[]
  createdAt: Date
}

const hour = 60 * 60 * 1000
const seedTime = Date.now()

function hoursFromNow(hours: number) {
  return new Date(seedTime + hours * hour)
}

function seedBuyer(userId: string, name: string, hoursAgo: number, selections: Array<[GroupBuyProduct, number]>): BuyerEntry {
  const items = selections.map(([product, qty]) => ({
    productId: product.id, name: product.name, originalPrice: product.originalPrice, qty,
  }))
  return {
    userId, name, items, joinedAt: hoursFromNow(-hoursAgo),
    confirmedAmount: items.reduce((total, item) => total + item.originalPrice * item.qty, 0),
  }
}

type SeedGroup = Omit<GroupBuy, 'buyerCount' | 'currentAmount' | 'exitedUserIds' | 'gift'> & { gift?: string }

function seedGroup(group: SeedGroup): GroupBuy {
  return {
    ...group,
    gift: group.gift ?? '',
    exitedUserIds: [],
    buyerCount: group.buyers.length,
    currentAmount: group.buyers.reduce((total, buyer) => total + buyer.confirmedAmount, 0),
  }
}

const lipTint = { id: 'lip-tint', name: '水光唇釉｜玫瑰奶茶', originalPrice: 390 }
const blush = { id: 'blush', name: '雙色腮紅｜蜜桃粉', originalPrice: 350 }
const eyePalette = { id: 'eye-palette', name: '四色眼影盤｜冷粉棕', originalPrice: 590 }
const photoBook = { id: 'photo-book', name: 'FESTA 寫真冊', originalPrice: 1200 }
const pvcSet = { id: 'pvc-set', name: '成員 PVC 卡組（7 張）', originalPrice: 850 }
const patches = { id: 'patch-set', name: '刺繡貼片組', originalPrice: 390 }
const lightStick = { id: 'light-stick', name: '官方應援棒', originalPrice: 2200 }
const miniLight = { id: 'mini-light', name: '迷你應援棒吊飾', originalPrice: 950 }
const keyRing = { id: 'key-ring', name: '拍立得風卡套鑰匙圈', originalPrice: 480 }
const sticker = { id: 'sticker-set', name: '成員造型貼紙組', originalPrice: 220 }
const albumA = { id: 'album-a', name: '日版專輯｜初回 A 版', originalPrice: 720 }
const albumB = { id: 'album-b', name: '日版專輯｜初回 B 版', originalPrice: 680 }
const cardHolder = { id: 'card-holder', name: '毛絨小卡套｜奶油白', originalPrice: 420 }
const pouch = { id: 'pouch', name: '應援小物收納袋', originalPrice: 360 }
const bluray = { id: 'bluray', name: '演唱會藍光收錄版', originalPrice: 1490 }
const poster = { id: 'poster', name: '演唱會海報組', originalPrice: 350 }
const tradingCards = { id: 'trading-cards', name: '官方交換小卡包', originalPrice: 280 }
const concertTowel = { id: 'concert-towel', name: '巡演應援毛巾', originalPrice: 650 }
const pendant = { id: 'pendant', name: '應援棒造型吊飾', originalPrice: 450 }
const fanKit = { id: 'fan-kit', name: '會員周邊套組', originalPrice: 890 }

export const CLOSED_GROUP_TITLE = 'SEVENTEEN 小卡套與貼紙｜台北面交'
export const ORDERED_GROUP_TITLE = 'IVE 小卡套｜演唱會前一起買'

export const TRIAL_MAKEUP_GROUP_TITLE = '2aN × H2H 小卡拼單（試用）'

export const MOCK_GROUP_BUYS: GroupBuy[] = [
  seedGroup({
    id: 'gb001',
    title: TRIAL_MAKEUP_GROUP_TITLE,
    description: '我想湊蝦皮商城 2aN 的滿額小卡，買滿 NT$1,299 送 H2H 小卡 1 包。你有想買的彩妝可以一起點，我會統一在商城下單。',
    merchantName: '蝦皮商城',
    products: [lipTint, blush, eyePalette],
    sellerName: '王小明',
    sellerId: 'u001',
    sellerCompletedCount: 2,
    category: ['美妝保養', '官方周邊'],
    goal: 'H2H 聯名小卡包（1 包）',
    goalImageUrl: new URL(photocardPack, import.meta.url).href,
    status: '進行中',
    discountType: 'amount',
    discountValue: 10,
    threshold: 1299,
    deadline: hoursFromNow(20),
    note: '試用情境，商品、價格與圖片皆為示意。每件 NT$10 由發起人補貼，進度按商品原價計算。交貨方式可用聊天室約定；試用期間請勿付款。',
    buyers: [
      seedBuyer('u002', '陳小花', 0.5, [[lipTint, 1]]),
      seedBuyer('mock-b1', '周子晴', 3, [[blush, 1]]),
    ],
    createdAt: hoursFromNow(-18),
  }),
  seedGroup({
    id: 'gb002',
    title: 'BTS FESTA 周邊｜一起湊 Weverse 免運',
    description: '有想買 FESTA 寫真或成員卡組的朋友可以一起訂。我這邊收件，到貨後再約台北面交或店到店。',
    merchantName: 'Weverse Shop',
    products: [photoBook, pvcSet, patches],
    sellerName: 'ARMY_台灣',
    sellerId: 'army-seller',
    sellerCompletedCount: 5,
    category: ['官方周邊'],
    status: '進行中',
    discountType: 'percentage',
    discountValue: 9,
    threshold: 4500,
    deadline: hoursFromNow(72),
    buyers: [
      seedBuyer('u002', '陳小花', 24, [[photoBook, 1], [pvcSet, 1]]),
      seedBuyer('mock-b2', '許庭安', 23, [[pvcSet, 1]]),
    ],
    createdAt: hoursFromNow(-48),
  }),
  seedGroup({
    id: 'gb003',
    title: 'aespa 官方應援棒｜演唱會前一起補貨',
    description: '想在演唱會前補齊應援棒的小團，收貨後可約捷運站面交。門檻已達，發起人正在確認訂單。',
    merchantName: '官方周邊商店',
    products: [lightStick, miniLight],
    sellerName: 'MY_Wendy',
    sellerId: 'wendy-seller',
    sellerCompletedCount: 4,
    category: ['官方周邊'],
    goal: '應援棒收納束口袋（1 個）',
    status: '進行中',
    discountType: 'amount',
    discountValue: 50,
    threshold: 3000,
    deadline: hoursFromNow(96),
    buyers: [
      seedBuyer('u002', '陳小花', 96, [[lightStick, 1]]),
      seedBuyer('wendy-seller', 'MY_Wendy', 72, [[miniLight, 1]]),
    ],
    createdAt: hoursFromNow(-120),
  }),
  seedGroup({
    id: 'gb004',
    title: CLOSED_GROUP_TITLE,
    description: '想湊店家的滿額免運。截止後有買家經協商由發起人移除，目前低於門檻，發起人仍可確認是否下單。',
    merchantName: '粉絲周邊商店',
    products: [keyRing, sticker],
    sellerName: 'Carat_小希',
    sellerId: 'carat-seller',
    sellerCompletedCount: 3,
    category: ['潮流配件', '官方周邊'],
    status: '已截止',
    discountType: 'percentage',
    discountValue: 9.5,
    threshold: 1500,
    deadline: hoursFromNow(-25),
    buyers: [
      seedBuyer('u002', '陳小花', 49, [[keyRing, 2], [sticker, 1]]),
    ],
    createdAt: hoursFromNow(-96),
  }),
  seedGroup({
    id: 'gb005',
    title: 'NewJeans 日版專輯｜初回版拼單',
    description: '一起從日本唱片行訂，已完成選版，正在等店家確認庫存。',
    merchantName: '日本唱片行',
    products: [albumA, albumB],
    sellerName: 'Bunny_Hype',
    sellerId: 'bunny-seller',
    sellerCompletedCount: 2,
    category: ['官方周邊'],
    goal: '唱片行購入特典（1 份）',
    status: '已截止',
    discountType: 'amount',
    discountValue: 20,
    threshold: 2000,
    deadline: hoursFromNow(-24),
    buyers: [
      seedBuyer('mock-b5', '謝雨蓁', 60, [[albumA, 1], [albumB, 1]]),
      seedBuyer('mock-b6', '吳沛晴', 52, [[albumA, 1]]),
    ],
    createdAt: hoursFromNow(-96),
  }),
  seedGroup({
    id: 'gb006',
    title: ORDERED_GROUP_TITLE,
    description: '已向店家下單。等出貨後會在聊天室更新面交時間。',
    merchantName: '粉絲周邊商店',
    products: [cardHolder, pouch],
    sellerName: 'Dive_Yujin',
    sellerId: 'dive-seller',
    sellerCompletedCount: 6,
    category: ['潮流配件'],
    status: '已下單',
    discountType: 'amount',
    discountValue: 20,
    threshold: 1000,
    deadline: hoursFromNow(-48),
    buyers: [
      seedBuyer('u002', '陳小花', 84, [[cardHolder, 2]]),
      seedBuyer('mock-b8', '江昀庭', 54, [[pouch, 1]]),
    ],
    createdAt: hoursFromNow(-120),
  }),
  seedGroup({
    id: 'gb007',
    title: 'Stray Kids 巡演小物｜等出貨',
    description: '毛巾和吊飾已一起下單。到貨後會在聊天室約店到店或面交。',
    merchantName: '官方周邊商店',
    products: [concertTowel, pendant],
    sellerName: 'Stay_小傑',
    sellerId: 'stay-seller',
    sellerCompletedCount: 3,
    category: ['官方周邊'],
    status: '已下單',
    discountType: 'percentage',
    discountValue: 9.5,
    threshold: 1500,
    deadline: hoursFromNow(-36),
    buyers: [
      seedBuyer('mock-b11', '鄭以晴', 60, [[concertTowel, 1], [pendant, 2]]),
    ],
    createdAt: hoursFromNow(-120),
  }),
  seedGroup({
    id: 'gb008',
    title: 'TWICE 演唱會藍光與海報｜已交貨',
    description: '大家的品項都已取貨，謝謝一起湊單。',
    merchantName: '官方周邊商店',
    products: [bluray, poster],
    sellerName: 'Once_台灣',
    sellerId: 'once-seller',
    sellerCompletedCount: 7,
    category: ['官方周邊'],
    goal: '官方巡演貼紙（1 包）',
    status: '已完成',
    discountType: 'percentage',
    discountValue: 9.5,
    threshold: 1800,
    deadline: hoursFromNow(-144),
    buyers: [
      seedBuyer('mock-b9', '林俞安', 192, [[bluray, 1], [poster, 1]]),
    ],
    createdAt: hoursFromNow(-240),
  }),
  seedGroup({
    id: 'gb009',
    title: 'LE SSERAFIM 會員周邊｜已寄出',
    description: '兩份套組都已寄到，這次拼單已完成。',
    merchantName: '官方周邊商店',
    products: [fanKit],
    sellerName: 'FEARNOT_小瑀',
    sellerId: 'fearnot-seller',
    sellerCompletedCount: 5,
    category: ['官方周邊'],
    status: '已完成',
    discountType: 'amount',
    discountValue: 20,
    threshold: 1500,
    deadline: hoursFromNow(-168),
    buyers: [
      seedBuyer('mock-b12', '黃以棋', 192, [[fanKit, 2]]),
    ],
    createdAt: hoursFromNow(-240),
  }),
  seedGroup({
    id: 'gb010',
    title: 'EXO 小卡補包｜店家缺貨',
    description: '店家通知小卡包缺貨，這次先取消。',
    merchantName: '粉絲周邊商店',
    products: [tradingCards],
    sellerName: 'EXO-L_阿晴',
    sellerId: 'exol-seller',
    sellerCompletedCount: 1,
    category: ['官方周邊'],
    status: '已取消',
    discountType: 'amount',
    discountValue: 10,
    threshold: 1000,
    deadline: hoursFromNow(-72),
    cancelReason: '店家通知品項缺貨，本次未向商店下單。',
    buyers: [
      seedBuyer('mock-b10', '陳再芸', 96, [[tradingCards, 2]]),
    ],
    createdAt: hoursFromNow(-120),
  }),
]
