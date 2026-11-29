import { CLOSED_GROUP_TITLE, ORDERED_GROUP_TITLE, TRIAL_MAKEUP_GROUP_TITLE, type BuyerEntry, type GroupBuyStatus } from './groupBuys'

export interface ChatMessage {
  id: string
  senderId: string
  senderName: string
  text: string
  createdAt: Date
  read: boolean
}

export interface ChatRoom {
  id: string          // `${groupBuyId}__${buyerId}`
  groupBuyId: string
  groupBuyTitle: string
  groupBuyStatus: GroupBuyStatus
  participationEnded?: 'left' | 'removed'
  endedSelection?: Pick<BuyerEntry, 'items' | 'confirmedAmount'>
  sellerId: string
  sellerName: string
  buyerId: string
  buyerName: string
  messages: ChatMessage[]
  unreadBySeller: number
  unreadByBuyer: number
}

function minsAgo(m: number) {
  return new Date(Date.now() - m * 60000)
}
function hoursAgo(h: number) {
  return new Date(Date.now() - h * 3600000)
}
function daysAgo(d: number) {
  return new Date(Date.now() - d * 86400000)
}

export const MOCK_CHAT_ROOMS: ChatRoom[] = [
  // gb001 (王小明) × 陳小花
  {
    id: 'gb001__u002',
    groupBuyId: 'gb001',
    groupBuyTitle: TRIAL_MAKEUP_GROUP_TITLE,
    groupBuyStatus: '進行中',
    sellerId: 'u001',
    sellerName: '王小明',
    buyerId: 'u002',
    buyerName: '陳小花',
    unreadBySeller: 1,
    unreadByBuyer: 0,
    messages: [
      { id: 'm001', senderId: 'u002', senderName: '陳小花', text: '我選了玫瑰奶茶唇釉一支，這樣也可以一起算進門檻嗎？', createdAt: hoursAgo(0.5), read: true },
      { id: 'm002', senderId: 'u001', senderName: '王小明', text: '可以，這支會幫忙湊 NT$390。還差的金額在拼單頁上看得到。', createdAt: hoursAgo(0.5), read: true },
      { id: 'm003', senderId: 'u002', senderName: '陳小花', text: '那如果湊到了，可以在捷運站面交嗎？', createdAt: minsAgo(28), read: true },
      { id: 'm004', senderId: 'u001', senderName: '王小明', text: '可以，我會等商城送到之後在這裡約時間。', createdAt: minsAgo(28), read: true },
      { id: 'm005', senderId: 'u002', senderName: '陳小花', text: '好，我確認一下自己選的色號。', createdAt: minsAgo(25), read: true },
      { id: 'm006', senderId: 'u002', senderName: '陳小花', text: '看到了，是玫瑰奶茶，謝謝！', createdAt: minsAgo(20), read: false },
    ],
  },
  // gb001 (王小明) × mock-b1
  {
    id: 'gb001__mock-b1',
    groupBuyId: 'gb001',
    groupBuyTitle: TRIAL_MAKEUP_GROUP_TITLE,
    groupBuyStatus: '進行中',
    sellerId: 'u001',
    sellerName: '王小明',
    buyerId: 'mock-b1',
    buyerName: '周子晴',
    unreadBySeller: 0,
    unreadByBuyer: 1,
    messages: [
      { id: 'm010', senderId: 'mock-b1', senderName: '周子晴', text: '我想帶一顆蜜桃粉腮紅，剛選好了。', createdAt: hoursAgo(3), read: true },
      { id: 'm011', senderId: 'u001', senderName: '王小明', text: '有看到，謝謝幫忙！滿額小卡我會留下來收藏。', createdAt: hoursAgo(2), read: true },
      { id: 'm012', senderId: 'u001', senderName: '王小明', text: '收到你的選購品項了，我們再確認交貨方式。', createdAt: hoursAgo(1), read: false },
    ],
  },
  // gb002 (ARMY_台灣) × 陳小花
  {
    id: 'gb002__u002',
    groupBuyId: 'gb002',
    groupBuyTitle: 'BTS FESTA 周邊｜一起湊 Weverse 免運',
    groupBuyStatus: '進行中',
    sellerId: 'army-seller',
    sellerName: 'ARMY_台灣',
    buyerId: 'u002',
    buyerName: '陳小花',
    unreadBySeller: 0,
    unreadByBuyer: 2,
    messages: [
      { id: 'm020', senderId: 'army-seller', senderName: 'ARMY_台灣', text: '歡迎加入！PVC 卡組全套包含 7 名成員各一張。', createdAt: daysAgo(1), read: true },
      { id: 'm021', senderId: 'u002', senderName: '陳小花', text: '請問有辦法指定特定成員嗎？', createdAt: hoursAgo(20), read: true },
      { id: 'm022', senderId: 'army-seller', senderName: 'ARMY_台灣', text: '很抱歉，PVC 卡組是全套固定的，無法單選成員。', createdAt: hoursAgo(18), read: false },
      { id: 'm023', senderId: 'army-seller', senderName: 'ARMY_台灣', text: '不過如果你只想要特定成員，可以之後在我們社群交換喔！', createdAt: hoursAgo(18), read: false },
    ],
  },
  // gb003 (MY_Wendy) × 陳小花
  {
    id: 'gb003__u002',
    groupBuyId: 'gb003',
    groupBuyTitle: 'aespa 官方應援棒｜演唱會前一起補貨',
    groupBuyStatus: '進行中',
    sellerId: 'wendy-seller',
    sellerName: 'MY_Wendy',
    buyerId: 'u002',
    buyerName: '陳小花',
    unreadBySeller: 0,
    unreadByBuyer: 0,
    messages: [
      { id: 'm030', senderId: 'wendy-seller', senderName: 'MY_Wendy', text: '已收到你的選購品項，謝謝加入！手燈需下載官方 app，到時候會再提醒大家。', createdAt: daysAgo(3), read: true },
      { id: 'm031', senderId: 'u002', senderName: '陳小花', text: '好的，收到！期待演唱會！', createdAt: daysAgo(3), read: true },
    ],
  },
  {
    id: 'gb004__u002',
    groupBuyId: 'gb004',
    groupBuyTitle: CLOSED_GROUP_TITLE,
    groupBuyStatus: '已截止',
    sellerId: 'carat-seller',
    sellerName: 'Carat_小希',
    buyerId: 'u002',
    buyerName: '陳小花',
    unreadBySeller: 0,
    unreadByBuyer: 0,
    messages: [],
  },
  {
    id: 'gb006__u002',
    groupBuyId: 'gb006',
    groupBuyTitle: ORDERED_GROUP_TITLE,
    groupBuyStatus: '已下單',
    sellerId: 'dive-seller',
    sellerName: 'Dive_Yujin',
    buyerId: 'u002',
    buyerName: '陳小花',
    unreadBySeller: 0,
    unreadByBuyer: 0,
    messages: [],
  },
]
