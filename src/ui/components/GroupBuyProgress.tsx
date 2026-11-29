import { getGroupProgress } from '../../core/utils/groupBuyPresentation'
import { formatProductPrice } from '../../core/utils/productPrice'

interface Props {
  amount: number
  target: number
  labelled?: boolean
  projection?: boolean
}

export default function GroupBuyProgress({ amount, target, labelled = false, projection = false }: Props) {
  const { percent, remaining, reached } = getGroupProgress(amount, target)
  const label = projection ? '參與後預計進度' : '拼單進度'

  return (
    <div className="group-progress" data-reached={reached}>
      {(labelled || projection) && <span className="group-progress__label">{label}</span>}
      <div className="group-progress__metrics">
        <span>{reached ? <strong>{projection ? '預計達標' : '已達標'}</strong> : <>還差 <strong>{formatProductPrice(remaining)}</strong></>}</span>
        <strong>{percent}%</strong>
      </div>
      <progress
        value={percent}
        max={100}
        aria-label={label}
        aria-valuetext={reached ? `100%，${projection ? '預計達標' : '已達標'}` : `${percent}%，還差 ${formatProductPrice(remaining)}`}
      />
      {(labelled || projection) && <span className="group-progress__base">{formatProductPrice(amount)} / {formatProductPrice(target)}</span>}
    </div>
  )
}
