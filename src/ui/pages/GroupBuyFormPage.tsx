import Dialog from '../components/ConfirmDialog'
import { useEffect, useRef, useState } from 'react'
import { Navigate, useBeforeUnload, useBlocker, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useGroupBuyStore } from '../../core/store/groupBuyStore'
import { useGlobalStore } from '../../core/store/globalStore'
import { CATEGORY_OPTIONS, type GroupBuyCategory } from '../../core/mock/groupBuys'
import PhoneBindingModal from '../components/PhoneBindingModal'
import FormImageUpload from '../components/FormImageUpload'
import CatalogMedia from '../components/CatalogMedia'
import DiscountBadge from '../components/DiscountBadge'
import { resolveProductLink } from '../../core/mock/productLinkResolver'
import { getGoalName } from '../../core/utils/groupBuyPresentation'
import EmptyState from '../components/EmptyState'
import Icon from '../components/Icon'
import { formatProductPrice, validateGroupDiscount } from '../../core/utils/productPrice'
import { countsTowardLimit, imageByteLimit, imageFormats, isWebUrl, SELLER_LIMIT, validOriginalPrice } from '../../core/utils/groupBuyRules'
import { formatDeadline, toLocalDateTime } from '../../core/utils/time'
import { useOnline, useToast } from '../components/useFeedback'
import { FieldError, FormField as Field } from '../components/FormField'

function defaultDeadline(): string {
  const d = new Date()
  d.setDate(d.getDate() + 7)
  d.setHours(23, 59, 0, 0)
  return toLocalDateTime(d)
}

function minDeadline(): string {
  return toLocalDateTime(new Date())
}

interface FormValues {
  title: string
  merchantName: string
  products: ProductDraft[]
  categories: GroupBuyCategory[]
  goal: string
  goalImageUrl: string
  discountType: 'percentage' | 'amount'
  discountValue: string
  threshold: string
  gift: string
  deadline: string
  link: string
  note: string
}

interface ProductDraft {
  id: string
  name: string
  originalPrice: string
  imageUrl: string
  sourceUrl: string
}

function emptyProduct(): ProductDraft {
  return { id: crypto.randomUUID(), name: '', originalPrice: '', imageUrl: '', sourceUrl: '' }
}

type FormErrors = Record<string, string | undefined>
type ProductField = 'name' | 'originalPrice' | 'sourceUrl' | 'imageUrl'
type Step = 'goal' | 'products' | 'review'
const steps: Step[] = ['goal', 'products', 'review']
const stepLabels = { goal: '設定拼單目標', products: '加入可選商品', review: '確認並發布' }
const goalFields = ['title', 'threshold', 'goal', 'deadline', 'categories', 'link']
const reviewFields = ['gift', 'note']
const editTargets: Record<string, { step: Step; field: string }> = {
  'gift-image': { step: 'goal', field: 'group-goalImageUrl' },
  deadline: { step: 'goal', field: 'group-deadline' },
  products: { step: 'products', field: 'group-step-products' },
  notes: { step: 'review', field: 'group-note' },
}

function focusField(id: string) {
  const field = document.getElementById(id)
  const details = field?.closest('details')
  if (details) details.open = true
  const control = field?.querySelector<HTMLElement>('button:not([disabled])') ?? field
  control?.focus({ preventScroll: true })
  control?.scrollIntoView({ block: 'center' })
}

interface LinkRequest {
  controller: AbortController
  keepName: boolean
  keepImage: boolean
}

const productField = (id: string, field: ProductField) => `product-${id}-${field}`

export default function GroupBuyFormPage() {
  const { id } = useParams<{ id?: string }>()
  const { search } = useLocation()
  return <GroupBuyForm key={id ? id + search : 'new'} id={id} />
}

function GroupBuyForm({ id }: { id?: string }) {
  const navigate = useNavigate()
  const location = useLocation()
  const isEdit = !!id

  const { groupBuys, createGroupBuy, updateGroupBuy } = useGroupBuyStore()
  const currentUser = useGlobalStore((s) => s.currentUser)

  const existing = isEdit ? groupBuys.find((g) => g.id === id) : undefined
  const usesCatalog = !isEdit || !!existing?.products
  const orderedProductIds = new Set(existing?.buyers.flatMap((buyer) => buyer.items.map((item) => item.productId)))

  const confirmedSum = existing?.currentAmount ?? 0

  const [values, setValues] = useState<FormValues>(() => ({
    title: existing?.title ?? '',
    merchantName: existing?.merchantName ?? '',
    products: existing?.products?.map((product) => ({
      id: product.id,
      name: product.name,
      originalPrice: String(product.originalPrice),
      imageUrl: product.imageUrl ?? '',
      sourceUrl: product.sourceUrl ?? '',
    })) ?? (isEdit ? [] : [emptyProduct()]),
    categories: existing?.category ?? [],
    goal: existing ? existing.goal?.trim() || '無' : '',
    goalImageUrl: existing?.goalImageUrl ?? '',
    discountType: existing?.discountType ?? 'percentage',
    discountValue: existing ? String(existing.discountValue) : '',
    threshold: existing ? String(existing.threshold) : '',
    gift: existing?.gift ?? '',
    deadline: existing
      ? toLocalDateTime(existing.deadline)
      : defaultDeadline(),
    link: existing?.link ?? '',
    note: existing?.note ?? '',
  }))
  const [errors, setErrors] = useState<FormErrors>({})
  const [showBuyerWarning, setShowBuyerWarning] = useState(false)
  const [showPhoneModal, setShowPhoneModal] = useState(true)
  const [imageStatus, setImageStatus] = useState<Record<string, string>>({})
  const [linkStatus, setLinkStatus] = useState<Record<string, string>>({})
  const requests = useRef(new Map<string, LinkRequest>())
  const [collapsed, setCollapsed] = useState<string[]>([])
  const [returnToReview, setReturnToReview] = useState(false)
  const targetKey = new URLSearchParams(location.search).get('section') ?? ''
  const editTarget = isEdit && Object.hasOwn(editTargets, targetKey) ? editTargets[targetKey] : undefined
  const [step, setStep] = useState<Step>(editTarget?.step ?? 'goal')
  const busy = imageStatus.goal === 'loading' ||
    values.products.some(({ id }) => imageStatus[id] === 'loading' || linkStatus[id] === 'loading')
  useEffect(() => {
    const active = requests.current
    return () => {
      for (const request of active.values()) request.controller.abort()
      active.clear()
    }
  }, [])
  const [original] = useState(values)
  const saved = useRef(false)
  const dirty = (Object.keys(values) as Array<keyof FormValues>).some((field) => {
    if (field === 'categories' || field === 'products') return false
    return original[field] !== values[field]
  }) || original.categories.join() !== values.categories.join() || original.products.length !== values.products.length ||
    values.products.some((product, index) =>
      (Object.keys(product) as Array<keyof ProductDraft>).some((field) => product[field] !== original.products[index][field]))
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    !saved.current && dirty && (currentLocation.pathname !== nextLocation.pathname ||
      (isEdit && currentLocation.search !== nextLocation.search)))
  useBeforeUnload((event) => {
    if (!dirty || saved.current) return
    event.preventDefault()
    event.returnValue = ''
  })
  const online = useOnline()
  const showToast = useToast((state) => state.show)
  const [saveError, setSaveError] = useState('')
  const [earliestDeadline] = useState(minDeadline)

  const activeCount = groupBuys.filter(
    (g) => countsTowardLimit(g) && g.sellerId === currentUser.id
  ).length
  const isAtLimit = !isEdit && activeCount >= SELLER_LIMIT

  const [initiallyEditable] = useState(() => !isEdit || existing?.status === '進行中')
  const isReadOnly = isEdit && existing?.status !== '進行中'

  useEffect(() => {
    if (!editTarget || isReadOnly || !currentUser.phoneVerified) return
    const frame = requestAnimationFrame(() => focusField(editTarget.field))
    return () => cancelAnimationFrame(frame)
  }, [editTarget, isReadOnly, currentUser.phoneVerified])

  function goToStep(next: Step) {
    setStep(next)
    requestAnimationFrame(() => focusField('group-step-' + next))
  }

  function set(field: Exclude<keyof FormValues, 'products' | 'categories' | 'discountType'>, value: string) {
    setValues((v) => ({ ...v, [field]: value }))
    setErrors((e) => ({ ...e, [field]: '' }))
  }

  function setProducts(products: ProductDraft[]) {
    setValues((v) => ({ ...v, products }))
    setErrors((e) => ({ ...e, products: undefined }))
  }

  function cancelLink(id: string) {
    requests.current.get(id)?.controller.abort()
    requests.current.delete(id)
    setLinkStatus((status) => ({ ...status, [id]: '' }))
  }

  function setProductField(id: string, field: ProductField, value: string) {
    if (field === 'sourceUrl') cancelLink(id)
    const pending = requests.current.get(id)
    if (pending && field === 'name') pending.keepName = true
    if (pending && field === 'imageUrl') pending.keepImage = true
    setValues((previous) => ({
      ...previous,
      products: previous.products.map((product) => product.id === id ? { ...product, [field]: value } : product),
    }))
    setErrors((previous) => ({ ...previous, [productField(id, field)]: undefined }))
  }

  async function importLink(product: ProductDraft, ordered: boolean) {
    const id = product.id
    const source = product.sourceUrl.trim()
    const field = productField(id, 'sourceUrl')
    if (!isWebUrl(source)) {
      setErrors((previous) => ({ ...previous, [field]: '請輸入有效的 HTTP 或 HTTPS 商品網址。' }))
      focusField('group-' + field)
      return
    }

    cancelLink(id)
    const request = { controller: new AbortController(), keepName: ordered, keepImage: false }
    requests.current.set(id, request)
    setLinkStatus((status) => ({ ...status, [id]: 'loading' }))
    try {
      const result = await resolveProductLink(source, request.controller.signal)
      let imageUrl: string | undefined
      if (result.imageUrl && !request.keepImage) {
        try {
          const image = new Image()
          image.src = result.imageUrl
          await image.decode()
          imageUrl = image.src
        } catch {
          // Keep the current image when the returned image cannot be displayed.
        }
      }
      if (requests.current.get(id) !== request) return
      const name = request.keepName ? undefined : result.name
      const image = request.keepImage ? undefined : imageUrl
      if (name || image) {
        setValues((previous) => ({
          ...previous,
          products: previous.products.map((entry) => entry.id === id && entry.sourceUrl.trim() === source ? {
            ...entry,
            name: name ?? entry.name,
            imageUrl: image ?? entry.imageUrl,
          } : entry),
        }))
        if (name) setErrors((previous) => ({ ...previous, [productField(id, 'name')]: undefined }))
      }
      let message = '無法帶入商品資料。可保留連結，手填品名與原價或上傳圖片。'
      if (result.imageUrl && !imageUrl && !request.keepImage) {
        message = (name ? '已帶入品名。' : '') + '來源圖片載入失敗，可手動上傳。'
      } else if (name && image) {
        message = '已帶入品名與圖片，請確認品名並填寫新台幣原價。'
      } else if (name) {
        message = '已帶入品名。可手動上傳圖片，並填寫新台幣原價。'
      } else if (image) {
        message = ordered ? '已帶入圖片。已被選購的品名與原價維持鎖定。' :
          request.keepName ? '已帶入圖片，並保留你編輯的品名。' : '已帶入圖片，請手填品名與新台幣原價。'
      } else if ((result.name && request.keepName && !ordered) || (result.imageUrl && request.keepImage)) {
        message = '已保留你手動編輯的資料。'
      }
      setLinkStatus((status) => ({ ...status, [id]: message }))
    } catch (error) {
      if (requests.current.get(id) !== request) return
      const timedOut = error instanceof DOMException && error.name === 'TimeoutError'
      setLinkStatus((status) => ({
        ...status,
        [id]: timedOut ? '帶入逾時。可重試，或手填品名與原價並上傳圖片。' : '帶入失敗。可手填品名與原價並上傳圖片。',
      }))
    } finally {
      if (requests.current.get(id) === request) requests.current.delete(id)
    }
  }

  async function readImage(id: string, file: File, onRead: (data: string) => void) {
    const pending = requests.current.get(id)
    if (pending && id !== 'goal') pending.keepImage = true
    if (!imageFormats.includes(file.type) || file.size > imageByteLimit) {
      setImageStatus((status) => ({ ...status, [id]: '請選擇 5 MB 以內的 JPG、PNG、WebP、GIF 或 AVIF 圖片。' }))
      return
    }
    setImageStatus((status) => ({ ...status, [id]: 'loading' }))
    try {
      const data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = reject
        reader.readAsDataURL(file)
      })
      const preview = new Image()
      preview.src = data
      await preview.decode()
      onRead(data)
      setImageStatus((status) => ({ ...status, [id]: '' }))
    } catch {
      setImageStatus((status) => ({ ...status, [id]: '圖片讀取失敗，請再試一次。' }))
    }
  }

  function toggleCategory(cat: GroupBuyCategory) {
    setErrors((e) => ({ ...e, categories: '' }))
    setValues((v) => {
      const has = v.categories.includes(cat)
      if (has) return { ...v, categories: v.categories.filter((c) => c !== cat) }
      if (v.categories.length >= 3) return v  // max 3
      return { ...v, categories: [...v.categories, cat] }
    })
  }

  function setDiscountType(discountType: FormValues['discountType']) {
    setValues((previous) => ({ ...previous, discountType, discountValue: '' }))
    setErrors((previous) => ({ ...previous, discountValue: undefined }))
  }

  function validate(): FormErrors {
    const e: FormErrors = {}
    if (!values.title.trim()) e.title = '請填寫商品 / 活動名稱'
    else if (values.title.trim().length > 50) e.title = '名稱不可超過 50 字'

    if (usesCatalog && !values.products.length) e.products = '請至少新增一項商品。'
    for (const product of values.products) {
      if (!product.name.trim() || product.name.trim().length > 50) e[productField(product.id, 'name')] = '請填寫 1 至 50 字的品名。'
      if (!validOriginalPrice(product.originalPrice)) e[productField(product.id, 'originalPrice')] = '原價須大於 0，且最多兩位小數。'
      if (product.sourceUrl.trim() && !isWebUrl(product.sourceUrl.trim())) e[productField(product.id, 'sourceUrl')] = '請輸入有效的 HTTP 或 HTTPS 商品網址。'
    }

    if (values.categories.length === 0) e.categories = '請選擇至少一個商品分類'
    else if (values.categories.length > 3) e.categories = '最多選擇 3 個分類'

    if (!values.goal.trim()) e.goal = '請填寫滿額禮'
    else if (values.goal.trim().length > 100) e.goal = '滿額禮不可超過 100 字'

    if (!values.threshold) e.threshold = '請填寫滿額門檻'
    else if (Number(values.threshold) <= 0 || !Number.isSafeInteger(Math.round(Number(values.threshold) * 100))) e.threshold = '請輸入有效且大於 0 的門檻金額。'
    else if (existing && Number(values.threshold) < existing.threshold && Number(values.threshold) < confirmedSum) {
      e.threshold = `門檻不可調低到目前已生效金額 ${formatProductPrice(confirmedSum)} 以下。`
    }

    if (values.gift.trim().length > 200) e.gift = '贈品說明不可超過 200 字'

    if (!values.discountValue) e.discountValue = '請填寫優惠數值'
    else {
      const products = values.products.filter((product) => validOriginalPrice(product.originalPrice))
        .map(({ originalPrice }) => ({ originalPrice: Number(originalPrice) }))
      const discountError = validateGroupDiscount({ discountType: values.discountType, discountValue: Number(values.discountValue) }, products)
      if (discountError) e.discountValue = discountError
    }

    if (!values.deadline) e.deadline = '請選擇截止時間'
    else if (!(new Date(values.deadline) > new Date())) e.deadline = '截止時間需晚於現在'

    if (values.link.trim() && !isWebUrl(values.link.trim())) {
      e.link = '活動連結需為有效 URL（以 http:// 或 https:// 開頭）'
    }

    if (values.note.length > 500) e.note = '詳細說明不可超過 500 字'

    return e
  }

  function handleSubmit() {
    if (isReadOnly || isAtLimit || !currentUser.phoneVerified || busy || !online) return
    if (!isEdit && step !== 'review') {
      if (validateSubmission(step)) {
        goToStep(step === 'products' || returnToReview ? 'review' : 'products')
        setReturnToReview(false)
      }
      return
    }
    if (!validateSubmission()) return

    if (isEdit && existing && existing.buyerCount > 0) {
      setShowBuyerWarning(true)
      return
    }

    doSave()
  }

  function validateSubmission(only?: Step) {
    const nextErrors = validate()
    const productFields = ['products', ...values.products.flatMap(({ id }) =>
      (['sourceUrl', 'name', 'originalPrice'] as const).map((field) => productField(id, field))), 'discountValue']
    const sections = { goal: goalFields, products: productFields, review: reviewFields }
    const fields = only ? sections[only] : steps.flatMap((section) => sections[section])
    const invalid = fields.filter((field) => nextErrors[field])
    setErrors((previous) => ({
      ...previous,
      ...Object.fromEntries(fields.map((field) => [field, nextErrors[field]])),
    }))
    const first = invalid[0]
    if (!first) return true
    const targetStep = steps.find((section) => sections[section].includes(first))!
    if (!only && !isEdit && step === 'review' && targetStep !== 'review') setReturnToReview(true)
    setStep(targetStep)
    setCollapsed((previous) => previous.filter((id) => !invalid.some((field) => field.startsWith('product-' + id + '-'))))
    requestAnimationFrame(() => focusField('group-' + first))
    return false
  }

  function doSave() {
    if (saved.current || busy || !validateSubmission()) return
    setSaveError('')
    const input = {
      title: values.title.trim(),
      description: existing?.description ?? '',
      merchantName: values.merchantName.trim() || undefined,
      products: usesCatalog ? values.products.map((product) => ({
        id: product.id,
        name: product.name.trim(),
        originalPrice: Number(product.originalPrice),
        imageUrl: product.imageUrl || undefined,
        sourceUrl: product.sourceUrl.trim() || undefined,
      })) : undefined,
      category: values.categories,
      goal: values.goal.trim() || undefined,
      goalImageUrl: values.goalImageUrl || undefined,
      discountType: values.discountType,
      discountValue: Number(values.discountValue),
      threshold: Number(values.threshold),
      gift: values.gift.trim(),
      deadline: new Date(values.deadline),
      link: values.link.trim() || undefined,
      note: values.note.trim() || undefined,
    }

    const idToOpen = isEdit && id
      ? (updateGroupBuy(id, input) ? id : undefined)
      : createGroupBuy(input, currentUser.id, currentUser.name)?.id
    if (!idToOpen) {
      setSaveError('目前無法儲存。請確認連線、名額、拼單狀態及欄位內容。')
      return
    }
    saved.current = true
    showToast(isEdit ? '拼單已更新' : '拼單已建立')
    navigate(`/group-buy/${idToOpen}`, { replace: true })
  }

  if (!currentUser.isLoggedIn) return <Navigate to="/login" state={{ returnTo: location.pathname + location.search }} replace />
  if (isEdit && existing?.sellerId !== currentUser.id) return <Navigate to="/my-group-buys" replace />

  if (isAtLimit) {
    return (
      <div className="workspace-page">
        <header className="workspace-heading"><h1 className="page-title">建立拼單</h1></header>
        <EmptyState icon="alert" title="已達拼單上限"
          description={`你目前有 ${activeCount} 筆進行中或已截止的拼單，上限為 ${SELLER_LIMIT} 筆。`}>
          <button className="button" onClick={() => navigate('/my-group-buys')}>前往我的拼單</button>
        </EmptyState>
      </div>
    )
  }

  if (!currentUser.phoneVerified) {
    return (
      <div className="group-form">
        <div className="group-form__fields">
          <p>完成手機驗證後即可建立或編輯拼單。</p>
          <button className="button" onClick={() => setShowPhoneModal(true)}>綁定手機</button>
        </div>
        {showPhoneModal && <PhoneBindingModal onClose={() => setShowPhoneModal(false)} />}
      </div>
    )
  }

  if (isReadOnly && existing && !initiallyEditable) {
    return (
      <div className="workspace-page">
        <header className="workspace-heading"><h1 className="page-title">編輯拼單</h1></header>
        <EmptyState icon="lock" title="無法編輯" description={`這筆拼單的狀態為「${existing.status}」。`}>
          <button className="button" onClick={() => navigate('/group-buy/' + id)}>返回</button>
        </EmptyState>
      </div>
    )
  }

  const stepNumber = steps.indexOf(step) + 1
  const activeLabel = isEdit && step === 'review' ? '詳細說明與贈品' : stepLabels[step]
  const goalName = getGoalName(values)
  const action = isEdit ? '儲存拼單' : step === 'review' ? '發布拼單' : returnToReview ? '返回確認' : '下一步'
  const editGroup = (next: Step) => {
    setReturnToReview(true)
    goToStep(next)
  }

  function startProduct(field: 'sourceUrl' | 'name') {
    const blank = values.products.find(({ sourceUrl, name, originalPrice, imageUrl }) => !sourceUrl && !name && !originalPrice && !imageUrl)
    const product = blank ?? emptyProduct()
    if (!blank) setProducts([...values.products, product])
    requestAnimationFrame(() => focusField('group-' + productField(product.id, field)))
  }

  return (
    <div className="group-form">
      <div className="group-form__header">
        <button type="button" className="icon-button" onClick={() => window.history.state?.idx ? navigate(-1) : navigate('/my-group-buys')} aria-label="返回"><Icon name="arrowLeft" /></button>
        <h1 className="page-title">{isEdit ? '編輯拼單' : '建立拼單'}</h1>
        {isEdit && <button form="group-buy-form" type="submit" className="button" disabled={busy || !online || isReadOnly}>儲存拼單</button>}
      </div>

      <form id="group-buy-form" className="group-form__workflow" noValidate onSubmit={(event) => { event.preventDefault(); handleSubmit() }}>
        {isReadOnly && <p className="inline-notice" role="status">拼單狀態已變更，無法儲存。你仍可查看並複製已輸入的內容。</p>}
        {isEdit ? (
          <nav className="group-form__choices" aria-label="編輯區塊">
            {steps.map((section) => <button key={section} type="button" className="filter-button" aria-pressed={section === step}
              onClick={() => goToStep(section)}>{section === 'goal' ? '拼單目標' : section === 'products' ? '商品與優惠' : '說明與贈品'}</button>)}
          </nav>
        ) : (
          <ol className="form-steps" aria-label="建立進度">
            {steps.map((section, index) => <li key={section} aria-current={section === step ? 'step' : undefined}>
              <span aria-hidden="true">{index + 1}</span>{index === 0 ? '拼單目標' : index === 1 ? '可選商品' : '確認發布'}
            </li>)}
          </ol>
        )}
        <h2 id={'group-step-' + step} tabIndex={-1} className="group-form__step-title">{isEdit ? activeLabel : `${stepNumber}／3 ${activeLabel}`}</h2>

        <section className="group-form__section" hidden={step !== 'goal'} aria-label="拼單目標">
          <Field label="商品 / 活動名稱" inputId="group-title" required error={errors.title}>
            <input
              id="group-title" aria-required="true" aria-invalid={!!errors.title} aria-describedby={errors.title ? "group-title-error" : undefined}
              type="text"
              value={values.title}
              onChange={(e) => set('title', e.target.value)}
              placeholder="例：2aN × H2H 小卡拼單"
              maxLength={50}
              className="control"
            />
            <Counter current={values.title.length} max={50} />
          </Field>

          <Field label="滿額門檻（NT$）" inputId="group-threshold" required error={errors.threshold}>
            <input
              id="group-threshold" aria-required="true" aria-invalid={!!errors.threshold} aria-describedby={errors.threshold ? "group-threshold-error" : undefined}
              type="number"
              value={values.threshold}
              onChange={(e) => set('threshold', e.target.value)}
              placeholder="例：15000"
              min={0}
              step="any"
              className="control"
            />
            {isEdit && confirmedSum > 0 && (
              <p style={{ fontSize: 11, color: 'var(--kabo-color-brand-accent)', margin: 0 }}>
                目前已生效金額 {formatProductPrice(confirmedSum)}，調低門檻時不得低於此金額。
              </p>
            )}
          </Field>

          <Field label="滿額禮" inputId="group-goal" required error={errors.goal} hint="歸發起人">
            <input
              id="group-goal" aria-required="true" aria-invalid={!!errors.goal} aria-describedby={errors.goal ? 'group-goal-hint group-goal-error' : 'group-goal-hint'}
              type="text"
              value={values.goal}
              onChange={(e) => set('goal', e.target.value)}
              placeholder="例：H2H 聯名小卡包（1 包）"
              maxLength={100}
              className="control"
            />
            <p id="group-goal-hint" className="detail-small">若活動沒有滿額禮，請填寫「無」。電商活動提供的滿額禮歸發起人。</p>
            <Counter current={values.goal.length} max={100} />
          </Field>

          <FormImageUpload id="group-goalImageUrl" label="滿額禮圖片" src={values.goalImageUrl} status={imageStatus.goal}
            onChoose={(file) => void readImage('goal', file, (data) => set('goalImageUrl', data))}
            onRemove={() => { set('goalImageUrl', ''); setImageStatus((status) => ({ ...status, goal: '' })) }} />

          <Field label="截止時間" inputId="group-deadline" required error={errors.deadline}>
            <input
              id="group-deadline" aria-required="true" aria-invalid={!!errors.deadline} aria-describedby={errors.deadline ? "group-deadline-error" : undefined}
              type="datetime-local"
              value={values.deadline}
              onChange={(e) => set('deadline', e.target.value)}
              min={earliestDeadline}
              className="control"
            />
          </Field>

          <Field label="商品分類" required error={errors.categories}
            hint={values.categories.length > 0 ? `已選 ${values.categories.length}/3` : '1–3 個'}>
            <div id="group-categories" role="group" aria-label="商品分類" aria-describedby={errors.categories ? 'group-categories-error' : undefined} className="group-form__choices">
              {CATEGORY_OPTIONS.map((cat) => {
                const selected = values.categories.includes(cat)
                const disabled = !selected && values.categories.length >= 3
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={selected}
                    disabled={disabled}
                    onClick={() => toggleCategory(cat)}
                    className="filter-button"
                  >
                    {cat}
                  </button>
                )
              })}
            </div>
          </Field>

          <Field label="商店或電商平台" inputId="group-merchant" hint="選填">
            <input id="group-merchant" value={values.merchantName} maxLength={50}
              onChange={(event) => set('merchantName', event.target.value)} placeholder="例：Weverse Shop" className="control" />
          </Field>

          <Field label="活動連結" inputId="group-link" error={errors.link} hint="選填">
            <input
              id="group-link" aria-invalid={!!errors.link} aria-describedby={errors.link ? "group-link-error" : undefined}
              type="url"
              value={values.link}
              onChange={(e) => set('link', e.target.value)}
              placeholder="https://..."
              className="control"
            />
          </Field>
        </section>

        <section className="group-form__section" hidden={step !== 'products'} aria-label="商品與優惠">
          {usesCatalog && (
            <fieldset id="group-products" className="group-form__products" aria-describedby={errors.products ? 'group-products-error' : undefined}>
              <legend>可選商品</legend>
              <p className="detail-small">品名可加上色號、容量等規格。每項商品都適用同一種優惠。</p>
              <div className="group-form__choices">
                <button type="button" className="button button--secondary" onClick={() => startProduct('sourceUrl')}>貼商品連結</button>
                <button type="button" className="button button--secondary" onClick={() => startProduct('name')}>手動新增</button>
              </div>
              <FieldError id="group-products-error">{errors.products}</FieldError>
              {values.products.map((product, index) => {
                const ordered = orderedProductIds.has(product.id)
                const isCollapsed = collapsed.includes(product.id)
                const canCollapse = !!product.name.trim() && validOriginalPrice(product.originalPrice) &&
                  (!product.sourceUrl.trim() || isWebUrl(product.sourceUrl.trim())) &&
                  linkStatus[product.id] !== 'loading' && imageStatus[product.id] !== 'loading'
                const sourceId = 'group-' + productField(product.id, 'sourceUrl')
                const sourceError = errors[productField(product.id, 'sourceUrl')]
                const status = linkStatus[product.id]
                return (
                  <fieldset className="product-draft" key={product.id}>
                    <legend>商品 {index + 1}</legend>
                    {isCollapsed && <p className="product-draft__summary">{product.name} · {formatProductPrice(Number(product.originalPrice))}</p>}
                    <div className="product-draft__editor" hidden={isCollapsed}>
                      <Field label="商品網址" inputId={sourceId} hint="選填" error={sourceError}>
                        <input id={sourceId} aria-invalid={!!sourceError} aria-describedby={sourceError ? sourceId + '-error' : undefined}
                          type="url" value={product.sourceUrl} className="control" placeholder="https://..."
                          onChange={(event) => setProductField(product.id, 'sourceUrl', event.currentTarget.value)} />
                        <div className="group-form__choices">
                          <button type="button" className="button button--secondary" disabled={status === 'loading' || imageStatus[product.id] === 'loading'}
                            onClick={() => void importLink(product, ordered)}>帶入商品資料</button>
                          {status === 'loading' && <button type="button" className="text-button" onClick={() => {
                            cancelLink(product.id)
                            focusField('group-' + productField(product.id, ordered ? 'sourceUrl' : 'name'))
                          }}>改為手動填寫</button>}
                        </div>
                        <p className="detail-small">測試帶入範例 https://demo.kabo.invalid/full</p>
                        {status && <p role="status" className="detail-small">{status === 'loading' ? '正在帶入商品資料…' : status}</p>}
                      </Field>
                      {([
                        { name: 'name', label: '商品名稱', type: 'text' },
                        { name: 'originalPrice', label: '原價（NT$）', type: 'number' },
                      ] as const).map(({ name, label, type }) => {
                        const field = productField(product.id, name)
                        const inputId = 'group-' + field
                        return (
                          <Field key={name} label={label} inputId={inputId} required error={errors[field]}>
                            <input id={inputId} aria-required="true" aria-invalid={!!errors[field]}
                              aria-describedby={errors[field] ? inputId + '-error' : undefined}
                              type={type} value={product[name]} readOnly={ordered}
                              maxLength={name === 'name' ? 50 : undefined} min={name === 'originalPrice' ? 0.01 : undefined}
                              step={name === 'originalPrice' ? 0.01 : undefined}
                              onChange={(event) => setProductField(product.id, name, event.currentTarget.value)} className="control" />
                          </Field>
                        )
                      })}
                      <FormImageUpload id={'upload-' + product.id} label="商品圖片" src={product.imageUrl} status={imageStatus[product.id]}
                        onChoose={(file) => void readImage(product.id, file, (data) => setProductField(product.id, 'imageUrl', data))}
                        onRemove={() => {
                          setProductField(product.id, 'imageUrl', '')
                          setImageStatus((status) => ({ ...status, [product.id]: '' }))
                        }} />
                      {ordered && <p className="detail-small">已有買家選購，品名與單品價格已鎖定。</p>}
                    </div>
                    <div className="group-form__choices">
                      {(isCollapsed || canCollapse) && <button type="button" className="text-button" aria-expanded={!isCollapsed}
                        onClick={() => setCollapsed((previous) => isCollapsed ? previous.filter((id) => id !== product.id) : [...previous, product.id])}>
                        {isCollapsed ? '編輯商品' : '收合商品'}
                      </button>}
                      {!ordered && <button className="text-button" type="button" aria-label={`移除商品 ${index + 1}`} onClick={() => {
                        cancelLink(product.id)
                        setProducts(values.products.filter(({ id }) => id !== product.id))
                        requestAnimationFrame(() => focusField('group-products'))
                      }}>移除商品</button>}
                    </div>
                  </fieldset>
                )
              })}
            </fieldset>
          )}
          <fieldset className="group-form__field">
            <legend>優惠方式（必填）</legend>
            <div className="discount-options">
              {(['percentage', 'amount'] as const).map((type) => <label key={type}>
                <input type="radio" name="discountType" value={type} checked={values.discountType === type}
                  onChange={() => setDiscountType(type)} />
                {type === 'percentage' ? '每件折數' : '每件固定折抵'}
              </label>)}
            </div>
          </fieldset>
          <Field label={values.discountType === 'percentage' ? '折數' : '折抵金額（NT$）'} inputId="group-discountValue" required error={errors.discountValue}>
            <input
              id="group-discountValue" aria-required="true" aria-invalid={!!errors.discountValue} aria-describedby={errors.discountValue ? "group-discountValue-error" : undefined}
              type="number"
              value={values.discountValue}
              onChange={(e) => set('discountValue', e.target.value)}
              placeholder={values.discountType === 'percentage' ? '例：8.5（每件 8.5 折）' : '例：50（每件折 NT$50）'}
              step="any"
              min={values.discountType === 'percentage' ? '0.1' : '0'}
              max={values.discountType === 'percentage' ? '9.9' : undefined}
              className="control"
            />
          </Field>
        </section>

        <section className="group-form__section" hidden={step !== 'review'} aria-label="確認與補充說明">
          {!isEdit && <>
            <section className="form-review">
              <div className="form-review__heading">
                <h3>拼單目標</h3>
                <button type="button" className="text-button" onClick={() => editGroup('goal')}>修改拼單目標</button>
              </div>
              <strong>{values.title}</strong>
              {goalName && <>
                {values.goalImageUrl && <div className="form-review__image"><CatalogMedia src={values.goalImageUrl} /></div>}
                <p>滿額禮 · {goalName}（歸發起人）</p>
              </>}
              <p>滿額門檻 {formatProductPrice(Number(values.threshold))}</p>
              {values.deadline && <p>截止時間 {formatDeadline(new Date(values.deadline))}</p>}
              <p>{values.categories.join('・')}</p>
              {values.merchantName && <p>商店 · {values.merchantName}</p>}
              {values.link && <p>活動連結 · {values.link}</p>}
            </section>
            <section className="form-review">
              <div className="form-review__heading">
                <h3>商品與優惠</h3>
                <button type="button" className="text-button" onClick={() => editGroup('products')}>修改商品與優惠</button>
              </div>
              <DiscountBadge discount={{ discountType: values.discountType, discountValue: Number(values.discountValue) }} />
              <ul>
                {values.products.map((product) => <li key={product.id}>
                  {product.imageUrl && <CatalogMedia src={product.imageUrl} compact />}
                  <div><strong>{product.name}</strong><p>原價 {formatProductPrice(Number(product.originalPrice))}</p>
                    {product.sourceUrl && <p>{product.sourceUrl}</p>}</div>
                </li>)}
              </ul>
            </section>
          </>}
          <details className="form-review form-review__notes">
            <summary>補充說明（選填）</summary>
            <Field label="發起人另外提供的贈品說明" inputId="group-gift" error={errors.gift} hint="選填">
              <textarea
                id="group-gift" aria-invalid={!!errors.gift} aria-describedby={errors.gift ? "group-gift-error" : undefined}
                value={values.gift}
                onChange={(e) => set('gift', e.target.value)}
                placeholder="若另外提供贈品給參與者，可在此說明品項與條件"
                maxLength={200}
                rows={3}
                className="control"
              />
              <Counter current={values.gift.length} max={200} />
            </Field>
            <Field label="詳細說明" inputId="group-note" error={errors.note} hint="選填">
              <textarea
                id="group-note" aria-invalid={!!errors.note} aria-describedby={errors.note ? "group-note-error" : undefined}
                value={values.note}
                onChange={(e) => set('note', e.target.value)}
                placeholder="例如：所屬團體、商品項目描述、注意事項…"
                maxLength={500}
                rows={4}
                className="control"
              />
              <Counter current={values.note.length} max={500} />
            </Field>
          </details>
        </section>

        {saveError && <p className="field-error" role="alert">{saveError}</p>}
        {busy && <p className="detail-small" role="status">正在處理商品資料或圖片…</p>}
        {!isEdit && (
          <div className="group-form__actions">
            {step !== 'goal' && <button type="button" className="button button--secondary"
              onClick={() => goToStep(step === 'review' ? 'products' : 'goal')}>上一步</button>}
            <button type="submit" className="button" disabled={busy || !online || isReadOnly}>{action}</button>
          </div>
        )}
      </form>

      {blocker.state === 'blocked' && (
        <Dialog
          title="尚未儲存變更"
          message="離開後將清除這次尚未儲存的內容。"
          confirmLabel="離開且不儲存"
          cancelLabel="繼續編輯"
          danger
          onConfirm={() => blocker.proceed()}
          onCancel={() => blocker.reset()}
        />
      )}

      {showBuyerWarning && (
        <Dialog
          title="已有買家加入"
          message={`此拼單已有 ${existing?.buyerCount} 位買家加入，確定要修改拼單內容嗎？`}
          confirmLabel="確定修改"
          cancelLabel="取消"
          onConfirm={() => { setShowBuyerWarning(false); doSave() }}
          onCancel={() => setShowBuyerWarning(false)}
        />
      )}

    </div>
  )
}

// ── Sub-components ──────────────────────────────────────────────

function Counter({ current, max }: { current: number; max: number }) {
  const over = current > max
  return (
    <p style={{ fontSize: 11, color: over ? 'var(--kabo-color-status-danger)' : 'var(--kabo-color-text-muted)', margin: 0, textAlign: 'right' }}>
      {current}/{max}
    </p>
  )
}
