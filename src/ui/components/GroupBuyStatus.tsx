import type { GroupBuyStatus as Status } from '../../core/mock/groupBuys'

export const STATUS_LABELS: Record<string, string> = {
  '進行中': '招募中',
  '已截止': '已截單',
  '已滿額': '已滿額',
  '已下單': '已下單',
  '已完成': '已完成',
  '已取消': '已取消',
}

export default function GroupBuyStatus({ status }: { status: Status }) {
  return <span className="group-status" data-status={status}>{STATUS_LABELS[status] ?? status}</span>
}
