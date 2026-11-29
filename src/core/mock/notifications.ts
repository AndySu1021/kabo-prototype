import { TRIAL_MAKEUP_GROUP_TITLE } from './groupBuys'

export type NotifType =
  | 'buyer_joined'        // 新買家加入（賣家收）
  | 'buyer_items_updated' // 買家修改品項（賣家收）
  | 'buyer_left'          // 買家退出（賣家收）
  | 'buyer_removed'       // 被賣家移除（買家收）
  | 'group_reached'       // 拼單已達標（賣家收）
  | 'group_reopened'
  | 'chat_message'
  | 'group_closed'        // 拼單已截止（買家/賣家收）
  | 'group_completed'     // 拼單已完成（買家收）
  | 'group_cancelled'     // 拼單已取消（買家收）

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
]
