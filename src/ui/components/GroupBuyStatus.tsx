import type { GroupBuyStatus as Status } from '../../core/mock/groupBuys'

export default function GroupBuyStatus({ status }: { status: Status }) {
  return <span className="group-status" data-status={status}>{status}</span>
}
