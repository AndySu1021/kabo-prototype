import { CLOSED_GROUP_TITLE, ORDERED_GROUP_TITLE, TRIAL_MAKEUP_GROUP_TITLE } from './groupBuys'

const EXO_GROUP_TITLE = 'EXO 小卡補包｜店家缺貨'

export type NotifType =
  | 'buyer_joined'          // 新買家加入（賣家收）
  | 'buyer_items_updated'   // 買家修改品項（賣家收）
  | 'buyer_left'            // 買家退出（賣家收）
  | 'buyer_removed'         // 被賣家移除（買家收）
  | 'group_reached'         // 拼單已達標（發起人及有效買家收）
  | 'group_below_threshold' // 低於門檻（發起人收）
  | 'group_ordered'         // 舊有已下單通知
  | 'chat_message'
  | 'group_closed'          // 拼單已截止（買家/賣家收）
  | 'group_completed'       // 拼單已完成（買家收）
  | 'group_cancelled'       // 拼單已取消（買家收）
  | 'group_reopened'        // 拼單重新開啟（有效買家收）
  | 'deadline_reminder'     // 截止前 24 小時提醒（發起人及有效買家收）

export interface Notification {
  id: string
  type: NotifType
  title: string
  body: string
  linkTo: string    // route to navigate on click
  read: boolean
  createdAt: Date
  targetUserId: string  // which user this notif belongs to
}

function minsAgo(m: number) { return new Date(Date.now() - m * 60000) }
function hoursAgo(h: number) { return new Date(Date.now() - h * 3600000) }

export const MOCK_NOTIFICATIONS: Notification[] = [
  // For seller u001
  {
    id: 'n001', type: 'buyer_joined', targetUserId: 'u001',
    title: '新買家加入你的拼單',
    body: `陳小花 加入了「${TRIAL_MAKEUP_GROUP_TITLE}」`,
    linkTo: '/group-buy/gb001', read: false, createdAt: minsAgo(30),
  },
  {
    id: 'n002', type: 'buyer_joined', targetUserId: 'u001',
    title: '新買家加入你的拼單',
    body: `周子晴 加入了「${TRIAL_MAKEUP_GROUP_TITLE}」`,
    linkTo: '/group-buy/gb001', read: false, createdAt: hoursAgo(3),
  },
  {
    id: 'n003', type: 'group_below_threshold', targetUserId: 'carat-seller',
    title: '拼單低於滿額門檻',
    body: `「${CLOSED_GROUP_TITLE}」已低於 NT$1,500 的滿額門檻。`,
    linkTo: '/group-buy/gb004', read: false, createdAt: hoursAgo(20),
  },
  {
    id: 'n004', type: 'group_ordered', targetUserId: 'u002',
    title: '拼單已下單',
    body: `「${ORDERED_GROUP_TITLE}」已由發起人標記為已下單。`,
    linkTo: '/group-buy/gb006', read: false, createdAt: hoursAgo(45),
  },
  {
    id: 'n005', type: 'group_cancelled', targetUserId: 'mock-b10',
    title: '拼單已取消',
    body: `「${EXO_GROUP_TITLE}」拼單已取消。 原因：店家通知品項缺貨，本次未向商店下單。`,
    linkTo: '/group-buy/gb010', read: false, createdAt: hoursAgo(68),
  },
]
