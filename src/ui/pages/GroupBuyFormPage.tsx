import Dialog from '../components/ConfirmDialog'
import { useEffect, useRef, useState } from 'react'
import { Navigate, useBeforeUnload, useBlocker, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useGroupBuyStore } from '../../core/store/groupBuyStore'
import { useGlobalStore } from '../../core/store/globalStore'
import { CATEGORY_OPTIONS, type GroupBuy, type GroupBuyCategory } from '../../core/mock/groupBuys'
import PhoneBindingModal from '../components/PhoneBindingModal'
import FormImageUpload from '../components/FormImageUpload'
import CatalogMedia from '../components/CatalogMedia'
import DiscountBadge from '../components/DiscountBadge'
import { resolveProductLink } from '../../core/mock/productLinkResolver'
import { demoProductImages } from '../../core/mock/demoProductImages'
import { getGoalName } from '../../core/utils/groupBuyPresentation'
import EmptyState from '../components/EmptyState'
import Icon from '../components/Icon'
import { formatProductPrice, getProductOffer, validateGroupDiscount } from '../../core/utils/productPrice'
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
  hasEventGift: boolean
  goal: string
  goalImageUrl: string
  discountType: 'percentage' | 'amount'
  discountValue: string
  threshold: string
  hasBuyerGift: boolean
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
const stepLabels = { goal: '拼單目標', products: '商品與優惠', review: '確認發布' }
const stepDescriptions = { goal: '我想得到什麼', products: '買家可以得到什麼', review: '確認公開資訊' }
const goalFields = ['title', 'threshold', 'deadline', 'categories', 'goal', 'link', 'note']
function focusField(id: string) {
  const field = document.getElementById(id)
  const details = field?.closest('details')
  if (details) details.open = true
  const control = field?.querySelector<HTMLElement>('button:not([disabled])') ?? field
  control?.focus({ preventScroll: true })
  control?.scrollIntoView({ block: 'center' })
}

type ImportedField = Exclude<ProductField, 'sourceUrl'>

interface LinkRequest {
  controller: AbortController
  protectedFields: Set<ImportedField>
}

const productField = (id: string, field: ProductField) => `product-${id}-${field}`

export default function GroupBuyFormPage() {
  const [params] = useSearchParams()
  const copyId = params.get('copy')
  return <GroupBuyForm key={copyId ?? ''} copyId={copyId} />
}

function createDraft(source?: GroupBuy): FormValues {
  return {
    title: source?.title ?? '',
    merchantName: source?.merchantName ?? '',
    products: source?.products?.length ? source.products.map((product) => {
      const demo = demoProductImages[`${source.id}:${product.id}`]
      return {
        id: crypto.randomUUID(),
        name: product.name,
        originalPrice: String(product.originalPrice),
        imageUrl: product.imageUrl || (demo ? new URL(demo, window.location.href).href : ''),
        sourceUrl: product.sourceUrl ?? '',
      }
    }) : [emptyProduct()],
    categories: [...(source?.category ?? [])],
    hasEventGift: !!(source && getGoalName(source)),
    goal: (source && getGoalName(source)) ?? '',
    goalImageUrl: source?.goalImageUrl ?? '',
    discountType: source?.discountType ?? 'percentage',
    discountValue: source ? String(source.discountValue) : '',
    threshold: source ? String(source.threshold) : '',
    hasBuyerGift: !!source?.gift.trim(),
    gift: source?.gift ?? '',
    deadline: source ? '' : defaultDeadline(),
    link: source?.link ?? '',
    note: [source?.description, source?.note].filter(Boolean).join('\n\n'),
  }
}

function GroupBuyForm({ copyId }: { copyId: string | null }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { groupBuys, createGroupBuy } = useGroupBuyStore()
  const currentUser = useGlobalStore((s) => s.currentUser)

  const source = groupBuys.find((group) => group.id === copyId && group.sellerId === currentUser.id && currentUser.isLoggedIn)
  const [values, setValues] = useState(() => createDraft(source))
  const [errors, setErrors] = useState<FormErrors>({})
  const [showPhoneModal, setShowPhoneModal] = useState(true)
  const [imageStatus, setImageStatus] = useState<Record<string, string>>({})
  const [linkStatus, setLinkStatus] = useState<Record<string, string>>({})
  const requests = useRef(new Map<string, LinkRequest>())
  const manualFields = useRef(new Map<string, Set<ImportedField>>())
  const [collapsed, setCollapsed] = useState<string[]>([])
  const [returnToReview, setReturnToReview] = useState(false)
  const [step, setStep] = useState<Step>('goal')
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
    !saved.current && dirty && (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search))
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
  const isAtLimit = activeCount >= SELLER_LIMIT

  function goToStep(next: Step) {
    setStep(next)
    requestAnimationFrame(() => focusField('group-step-' + next))
  }

  function set<K extends Exclude<keyof FormValues, 'products' | 'categories' | 'discountType'>>(field: K, value: FormValues[K]) {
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
    else {
      const fields = manualFields.current.get(id) ?? new Set<ImportedField>()
      fields.add(field)
      manualFields.current.set(id, fields)
      requests.current.get(id)?.protectedFields.add(field)
    }
    setValues((previous) => ({
      ...previous,
      products: previous.products.map((product) => product.id === id ? { ...product, [field]: value } : product),
    }))
    setErrors((previous) => ({ ...previous, [productField(id, field)]: undefined }))
  }

  async function importLink(product: ProductDraft) {
    const id = product.id
    const source = product.sourceUrl.trim()
    const field = productField(id, 'sourceUrl')
    if (!isWebUrl(source)) {
      setErrors((previous) => ({ ...previous, [field]: '請輸入有效的 HTTP 或 HTTPS 商品網址。' }))
      focusField('group-' + field)
      return
    }

    cancelLink(id)
    const request = { controller: new AbortController(), protectedFields: new Set(manualFields.current.get(id)) }
    requests.current.set(id, request)
    setLinkStatus((status) => ({ ...status, [id]: 'loading' }))
    try {
      const result = await resolveProductLink(source, request.controller.signal)
      const fields = request.protectedFields
      let imageUrl: string | undefined
      let brokenImage = false
      if (result.imageUrl && !fields.has('imageUrl')) {
        try {
          const image = new Image()
          image.src = result.imageUrl
          await image.decode()
          imageUrl = image.src
        } catch {
          brokenImage = true
        }
      }
      if (requests.current.get(id) !== request) return

      const name = fields.has('name') ? undefined : result.name
      const image = fields.has('imageUrl') ? undefined : imageUrl
      const price = !fields.has('originalPrice') && result.originalPrice !== undefined && validOriginalPrice(String(result.originalPrice))
        ? String(result.originalPrice)
        : undefined
      if (name || image || price) {
        setValues((previous) => ({
          ...previous,
          products: previous.products.map((entry) => entry.id === id && entry.sourceUrl.trim() === source ? {
            ...entry,
            name: name ?? entry.name,
            imageUrl: image ?? entry.imageUrl,
            originalPrice: price ?? entry.originalPrice,
          } : entry),
        }))
        setErrors((previous) => ({
          ...previous,
          ...(name ? { [productField(id, 'name')]: undefined } : {}),
          ...(price ? { [productField(id, 'originalPrice')]: undefined } : {}),
        }))
      }

      let message = '無法帶入商品資料。可保留連結，手填品名與原價或上傳圖片。'
      if (brokenImage && !fields.has('imageUrl')) {
        message = (name ? '已帶入品名。' : '') + '來源圖片載入失敗，可手動上傳。'
      } else if (name && image && price) {
        message = '已帶入品名、圖片與原價。請確認商品資料。'
      } else if (name && image) {
        message = '已帶入品名與圖片，請確認品名並填寫新台幣原價。'
      } else if (name) {
        message = '已帶入品名。可手動上傳圖片，並填寫新台幣原價。'
      } else if (image) {
        message = fields.has('name') ? '已帶入圖片，並保留你編輯的品名。' : '已帶入圖片，請手填品名與新台幣原價。'
      } else if (price) {
        message = '已帶入原價，請確認商品資料。'
      } else if ((result.name && fields.has('name')) || (result.imageUrl && fields.has('imageUrl')) ||
        (result.originalPrice !== undefined && fields.has('originalPrice'))) {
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
    if (pending && id !== 'goal') pending.protectedFields.add('imageUrl')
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
    if (!values.title.trim()) e.title = '請填寫拼單名稱'
    else if (values.title.trim().length > 50) e.title = '名稱不可超過 50 字'

    if (!values.products.length) e.products = '請至少新增一項商品。'
    for (const product of values.products) {
      if (!product.name.trim() || product.name.trim().length > 50) e[productField(product.id, 'name')] = '請填寫 1 至 50 字的品名。'
      if (!validOriginalPrice(product.originalPrice)) e[productField(product.id, 'originalPrice')] = '原價須為正整數（整元 NTD）。'
      if (product.sourceUrl.trim() && !isWebUrl(product.sourceUrl.trim())) e[productField(product.id, 'sourceUrl')] = '請輸入有效的 HTTP 或 HTTPS 商品網址。'
    }

    if (values.categories.length === 0) e.categories = '請選擇至少一個商品分類'
    else if (values.categories.length > 3) e.categories = '最多選擇 3 個分類'

    if (values.hasEventGift && (!values.goal.trim() || values.goal.trim().length > 100)) e.goal = '請填寫 1 至 100 字的滿額禮名稱。'

    if (!values.threshold) e.threshold = '請填寫滿額門檻'
    else if (Number(values.threshold) <= 0 || !Number.isInteger(Number(values.threshold)) || !Number.isSafeInteger(Number(values.threshold))) e.threshold = '請輸入大於 0 的整數門檻金額（整元 NTD）。'

    if (values.hasBuyerGift && (!values.gift.trim() || values.gift.trim().length > 200)) e.gift = '請填寫 1 至 200 字的贈品內容與條件。'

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

    if (values.note.length > 500) e.note = '活動說明不可超過 500 字'

    return e
  }

  function handleSubmit() {
    if (isAtLimit || !currentUser.phoneVerified || busy || !online) return
    if (step !== 'review') {
      if (validateSubmission(step)) {
        goToStep(step === 'products' || returnToReview ? 'review' : 'products')
        setReturnToReview(false)
      }
      return
    }
    doSave()
  }

  function validateSubmission(only?: Step) {
    const nextErrors = validate()
    const productFields = ['products', ...values.products.flatMap(({ id }) =>
      (['sourceUrl', 'name', 'originalPrice'] as const).map((field) => productField(id, field))), 'discountValue', 'gift']
    const sections: Record<Step, string[]> = { goal: goalFields, products: productFields, review: [] }
    const fields = only ? sections[only] : steps.flatMap((section) => sections[section])
    const invalid = fields.filter((field) => nextErrors[field])
    setErrors((previous) => ({
      ...previous,
      ...Object.fromEntries(fields.map((field) => [field, nextErrors[field]])),
    }))
    const first = invalid[0]
    if (!first) return true
    const targetStep = steps.find((section) => sections[section].includes(first))!
    if (!only && step === 'review' && targetStep !== 'review') setReturnToReview(true)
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
      description: values.note.trim() || undefined,
      merchantName: values.merchantName.trim() || undefined,
      products: values.products.map((product) => ({
        id: product.id,
        name: product.name.trim(),
        originalPrice: Number(product.originalPrice),
        imageUrl: product.imageUrl || undefined,
        sourceUrl: product.sourceUrl.trim() || undefined,
      })),
      category: values.categories,
      goal: values.hasEventGift ? values.goal.trim() : '',
      goalImageUrl: values.hasEventGift ? values.goalImageUrl || undefined : undefined,
      discountType: values.discountType,
      discountValue: Number(values.discountValue),
      threshold: Number(values.threshold),
      gift: values.hasBuyerGift ? values.gift.trim() : '',
      deadline: new Date(values.deadline),
      link: values.link.trim() || undefined,
    }

    const idToOpen = createGroupBuy(input, currentUser.id, currentUser.name)?.id
    if (!idToOpen) {
      setSaveError('目前無法儲存。請確認連線、名額、拼單狀態及欄位內容。')
      return
    }
    saved.current = true
    showToast('拼單已建立')
    navigate(`/group-buy/${idToOpen}`, { replace: true })
  }

  if (!currentUser.isLoggedIn) return <Navigate to="/login" state={{ returnTo: location.pathname + location.search, intent: 'create' }} replace />

  if (copyId !== null && !source) {
    return <div className="workspace-page">
      <EmptyState icon="bag" title="無法複製這筆拼單" description="只能複製自己發起且仍可查看的拼單。">
        <button className="button" onClick={() => navigate('/my-group-buys')}>前往我的拼單</button>
      </EmptyState>
    </div>
  }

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
          <p>完成手機驗證後即可建立拼單。</p>
          <button className="button" onClick={() => setShowPhoneModal(true)}>綁定手機</button>
        </div>
        {showPhoneModal && <PhoneBindingModal onClose={() => setShowPhoneModal(false)} />}
      </div>
    )
  }

  const stepTitle = step === 'review' ? '確認買家將看到的資訊' : stepLabels[step]
  const goalName = values.hasEventGift ? values.goal.trim() : ''
  const action = step === 'review' ? '確認發布' : returnToReview ? '返回確認' : '下一步'
  const discount = { discountType: values.discountType, discountValue: Number(values.discountValue) }
  const previewProducts = values.products.flatMap((product) =>
    validOriginalPrice(product.originalPrice) ? [{ product, originalPrice: Number(product.originalPrice) }] : [],
  )
  const estimates = validateGroupDiscount(discount, previewProducts) ? [] : previewProducts.map((entry) => ({
    ...entry,
    offer: getProductOffer(entry, discount),
  }))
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
        <h1 className="page-title">建立拼單</h1>
      </div>

      <form id="group-buy-form" className="group-form__workflow" noValidate onSubmit={(event) => { event.preventDefault(); handleSubmit() }}>
        <ol className="steps-nav" role="list" aria-label="建立進度">
          {steps.map((section, index) => <li key={section} className="steps-nav__item"
            aria-current={section === step ? 'step' : undefined}>
            {index > 0 && <span className="steps-nav__sep" aria-hidden="true">›</span>}
            <span aria-hidden="true" className="steps-nav__marker">
              {index < steps.indexOf(step) ? <Icon name="check" size={16} /> : index + 1}
            </span>
            <span className="steps-nav__label">{stepLabels[section]}</span>
            <span className="steps-nav__desc">{stepDescriptions[section]}</span>
          </li>)}
        </ol>
        <h2 id={'group-step-' + step} tabIndex={-1} className="group-form__step-title">{stepTitle}</h2>

        <section className="group-form__section" hidden={step !== 'goal'} aria-label="拼單目標">
          <Field label="拼單名稱" inputId="group-title" required error={errors.title}>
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

          <div className="group-form__paired">
            <Field label="滿額門檻（NT$）" inputId="group-threshold" required error={errors.threshold}>
              <input
                id="group-threshold" aria-required="true" aria-invalid={!!errors.threshold} aria-describedby={errors.threshold ? "group-threshold-error" : undefined}
                type="number"
                value={values.threshold}
                onChange={(e) => set('threshold', e.target.value)}
                placeholder="例：15000"
                min={1}
                step={1}
                className="control"
              />
            </Field>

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
          </div>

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

          <fieldset className="group-form__field">
            <legend>活動滿額禮</legend>
            <div className="discount-options">
              <label><input name="eventGift" type="radio" checked={!values.hasEventGift} onChange={() => set('hasEventGift', false)} />無滿額禮</label>
              <label><input name="eventGift" type="radio" checked={values.hasEventGift} onChange={() => set('hasEventGift', true)} />有滿額禮</label>
            </div>
            <p className="detail-small">第三方商店的活動滿額禮歸發起人所有。</p>
            {values.hasEventGift && <>
              <Field label="滿額禮名稱" inputId="group-goal" required error={errors.goal} hint="歸發起人">
                <input
                  id="group-goal" aria-required="true" aria-invalid={!!errors.goal} aria-describedby={errors.goal ? 'group-goal-error' : undefined}
                  type="text"
                  value={values.goal}
                  onChange={(e) => set('goal', e.target.value)}
                  placeholder="例：H2H 聯名小卡包（1 包）"
                  maxLength={100}
                  className="control"
                />
                <Counter current={values.goal.length} max={100} />
              </Field>

              <FormImageUpload id="group-goalImageUrl" label="滿額禮圖片" src={values.goalImageUrl} status={imageStatus.goal}
                onChoose={(file) => void readImage('goal', file, (data) => set('goalImageUrl', data))}
                onRemove={() => { set('goalImageUrl', ''); setImageStatus((status) => ({ ...status, goal: '' })) }} />
            </>}
          </fieldset>

          <div className="group-form__paired">
            <Field label="商店或平台" inputId="group-merchant" hint="選填">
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
          </div>
          <Field label="活動說明" inputId="group-note" error={errors.note} hint="選填">
            <textarea id="group-note" value={values.note} onChange={(event) => set('note', event.target.value)}
              aria-invalid={!!errors.note} aria-describedby={errors.note ? 'group-note-error' : undefined}
              maxLength={500} rows={4} className="control" />
            <Counter current={values.note.length} max={500} />
          </Field>
        </section>

        <section className="group-form__section" hidden={step !== 'products'} aria-label="商品與優惠">
          <fieldset id="group-products" className="group-form__products" aria-describedby={errors.products ? 'group-products-error' : undefined}>
            <legend>可選商品</legend>
            <p className="detail-small">品名可加上色號、容量等規格。每項商品都適用同一種優惠。</p>
            <FieldError id="group-products-error">{errors.products}</FieldError>
            {values.products.map((product, index) => {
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
                          onClick={() => void importLink(product)}>帶入商品資料</button>
                        {status === 'loading' && <button type="button" className="text-button" onClick={() => {
                          cancelLink(product.id)
                          focusField('group-' + productField(product.id, 'name'))
                        }}>改為手動填寫</button>}
                      </div>
                      <p className="detail-small">測試帶入範例 https://demo.kabo.invalid/full</p>
                      {status && <p role="status" className="detail-small">{status === 'loading' ? '正在帶入商品資料…' : status}</p>}
                    </Field>
                    <div className="group-form__paired">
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
                              type={type} value={product[name]}
                              maxLength={name === 'name' ? 50 : undefined} min={name === 'originalPrice' ? 1 : undefined}
                              step={name === 'originalPrice' ? 1 : undefined}
                              onChange={(event) => setProductField(product.id, name, event.currentTarget.value)} className="control" />
                          </Field>
                        )
                      })}
                    </div>
                    <FormImageUpload id={'upload-' + product.id} label="商品圖片" src={product.imageUrl} status={imageStatus[product.id]}
                      onChoose={(file) => void readImage(product.id, file, (data) => setProductField(product.id, 'imageUrl', data))}
                      onRemove={() => {
                        setProductField(product.id, 'imageUrl', '')
                        setImageStatus((status) => ({ ...status, [product.id]: '' }))
                      }} />
                  </div>
                  <div className="group-form__choices">
                    {(isCollapsed || canCollapse) && <button type="button" className="text-button" aria-expanded={!isCollapsed}
                      onClick={() => setCollapsed((previous) => isCollapsed ? previous.filter((id) => id !== product.id) : [...previous, product.id])}>
                      {isCollapsed ? '編輯商品' : '收合商品'}
                    </button>}
                    <button className="text-button" type="button" aria-label={`移除商品 ${index + 1}`} onClick={() => {
                      cancelLink(product.id)
                      manualFields.current.delete(product.id)
                      setProducts(values.products.filter(({ id }) => id !== product.id))
                      requestAnimationFrame(() => focusField('group-products'))
                    }}>移除商品</button>
                  </div>
                </fieldset>
              )
            })}
            <div className="group-form__choices">
              <button type="button" className="button button--secondary" onClick={() => startProduct('sourceUrl')}>貼商品連結</button>
              <button type="button" className="button button--secondary" onClick={() => startProduct('name')}>新增商品</button>
            </div>
          </fieldset>
          <fieldset className="group-form__field">
            <legend>商品優惠</legend>
            <div className="group-form__paired group-form__discount">
              <Field label="優惠方式" inputId="group-discountType">
                <select id="group-discountType" className="control" value={values.discountType}
                  onChange={(event) => setDiscountType(event.target.value === 'amount' ? 'amount' : 'percentage')}>
                  <option value="percentage">每件折數</option>
                  <option value="amount">每件固定折抵</option>
                </select>
              </Field>
              <Field label={values.discountType === 'percentage' ? '折數' : '折抵金額（NT$）'} inputId="group-discountValue" required error={errors.discountValue}>
                <input id="group-discountValue" aria-required="true" aria-invalid={!!errors.discountValue}
                  aria-describedby={errors.discountValue ? 'group-discountValue-error' : undefined}
                  type="number" value={values.discountValue} onChange={(event) => set('discountValue', event.target.value)}
                  step={values.discountType === 'amount' ? 1 : 'any'}
                  min={values.discountType === 'percentage' ? 0.1 : 1}
                  max={values.discountType === 'percentage' ? 9.9 : undefined} className="control" />
              </Field>
            </div>
            {estimates.length > 0 && <div className="price-preview">
              <h3 className="price-preview__title">折後估價</h3>
              <ul>
                {estimates.map(({ product, originalPrice, offer }) => <li className="price-preview__row" key={product.id}>
                  <span>{product.name.trim() || `商品 ${values.products.indexOf(product) + 1}`}</span>
                  <span><del>{formatProductPrice(originalPrice)}</del> <strong>{offer.value}</strong></span>
                </li>)}
              </ul>
            </div>}
          </fieldset>
          <fieldset className="group-form__field">
            <legend>買家贈品</legend>
            <label className="group-form__choices">
              <input type="checkbox" checked={values.hasBuyerGift} onChange={(event) => set('hasBuyerGift', event.target.checked)} />
              我想額外提供買家贈品（選填）
            </label>
            {values.hasBuyerGift && <Field label="贈品內容和提供條件" inputId="group-gift" required error={errors.gift}>
              <textarea id="group-gift" aria-required="true" aria-invalid={!!errors.gift}
                aria-describedby={errors.gift ? 'group-gift-error' : undefined} value={values.gift}
                onChange={(event) => set('gift', event.target.value)} maxLength={200} rows={3} className="control" />
              <Counter current={values.gift.length} max={200} />
            </Field>}
          </fieldset>
        </section>

        <section className="group-form__section" hidden={step !== 'review'} aria-label="確認發布">
          <p className="inline-notice form-review__lock"><Icon name="lock" size={18} />
            發布後公開條件即鎖定，包含商品、優惠、截止時間與贈品。若要變更，請取消原拼單並重新發起。
          </p>
          <section className="form-review">
            <div className="form-review__heading">
              <h3>拼單目標與活動資訊</h3>
              <button type="button" className="text-button" onClick={() => editGroup('goal')}>修改拼單目標</button>
            </div>
            <strong>{values.title}</strong>
            <dl>
              <dt>滿額門檻</dt><dd>{formatProductPrice(Number(values.threshold))}</dd>
              <dt>截止時間</dt><dd>{values.deadline ? formatDeadline(new Date(values.deadline)) : '—'}</dd>
              <dt>商品分類</dt><dd>{values.categories.join('・')}</dd>
            </dl>
            {goalName && <>
              {values.goalImageUrl && <div className="form-review__image"><CatalogMedia src={values.goalImageUrl} /></div>}
              <p>滿額禮 · {goalName}（歸發起人）</p>
            </>}
            {values.merchantName && <p>商店 · {values.merchantName}</p>}
            {values.link && <p>活動連結 · {values.link}</p>}
            {values.note.trim() && <p className="form-review__description">{values.note.trim()}</p>}
          </section>
          <section className="form-review">
            <div className="form-review__heading">
              <h3>商品與優惠</h3>
              <button type="button" className="text-button" onClick={() => editGroup('products')}>修改商品與優惠</button>
            </div>
            <DiscountBadge discount={discount} />
            <ul>
              {estimates.map(({ product, offer }) => <li key={product.id}>
                <CatalogMedia src={product.imageUrl} compact />
                <div>
                  <strong>{product.name}</strong>
                  <p>{offer.label} {offer.value}</p>
                  {product.sourceUrl && <p>{product.sourceUrl}</p>}
                </div>
              </li>)}
            </ul>
            {values.hasBuyerGift && <p className="review-gift-summary">
              <Icon name="gift" size={18} /><span><strong>買家贈品</strong> {values.gift.trim()}</span>
            </p>}
          </section>
        </section>

        {saveError && <p className="field-error" role="alert">{saveError}</p>}
        {busy && <p className="detail-small" role="status">正在處理商品資料或圖片…</p>}
        <div className="group-form__actions">
          {step === 'goal' ? <button type="button" className="button button--secondary"
            onClick={() => navigate('/my-group-buys')}>取消</button> : <button type="button" className="button button--secondary"
            onClick={() => goToStep(step === 'review' ? 'products' : 'goal')}>上一步</button>}
          <button type="submit" className="button" disabled={busy || !online}>{action}</button>
        </div>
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
