import { useEffect, useLayoutEffect, useRef, useState, type FocusEvent } from 'react'
import { Link, useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { useGroupBuyStore } from '../../core/store/groupBuyStore'
import { useGlobalStore } from '../../core/store/globalStore'
import { CATEGORY_OPTIONS, type GroupBuy, type GroupBuyCategory } from '../../core/mock/groupBuys'
import { demoProductImages } from '../../core/mock/demoProductImages'
import CatalogMedia from '../components/CatalogMedia'
import GroupBuyCard from '../components/GroupBuyCard'
import EmptyState from '../components/EmptyState'
import Icon from '../components/Icon'
import { LoadingState } from '../components/Feedback'

const PAGE_SIZE = 5
const heroImages = ['gb001:lip-tint', 'gb002:photo-book', 'gb002:pvc-set'].map((id) => demoProductImages[id])

type FilterTab = '全部' | '進行中' | '已截止' | '已下單' | '已完成'
const FILTER_TABS: FilterTab[] = ['全部', '進行中', '已截止', '已下單', '已完成']
const sortLabels = {
  'upcoming-deadline': '即將截止',
  'closest-to-goal': '最接近達標',
  newest: '最新發布',
}
type SortKey = keyof typeof sortLabels
type BrowseState = {
  filterTab: FilterTab
  categories: GroupBuyCategory[]
  giftOnly: boolean
  sortKey: SortKey
  page: number
  scrollTop: number
}
const browseHistory = new Map<string, BrowseState>()

function progressRank(group: GroupBuy) {
  if (group.status !== '進行中') return 2
  return group.currentAmount >= group.threshold ? 1 : 0
}

function revealFocusedFilter(event: FocusEvent<HTMLDivElement>) {
  if (event.target.matches('.filter-button:focus-visible')) {
    event.target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
}

export default function ExplorePage() {
  const allGroupBuys = useGroupBuyStore((s) => s.groupBuys)
  const { currentUser } = useGlobalStore()
  const location = useLocation()
  const navigate = useNavigate()
  const navigationType = useNavigationType()
  const [restored] = useState(() => navigationType === 'POP' ? browseHistory.get(location.key) : undefined)
  const [filterTab, setFilterTab] = useState<FilterTab>(restored?.filterTab ?? '進行中')
  const [selectedCategories, setSelectedCategories] = useState<GroupBuyCategory[]>(restored?.categories ?? [])
  const [giftOnly, setGiftOnly] = useState(restored?.giftOnly ?? false)
  const [sortKey, setSortKey] = useState<SortKey>(restored?.sortKey ?? 'upcoming-deadline')
  const [page, setPage] = useState(restored?.page ?? 1)
  const [dismissedPrompt, setDismissedPrompt] = useState<string>()
  const showPhonePrompt = location.state?.showPhonePrompt && dismissedPrompt !== location.key
  const loaderRef = useRef<HTMLDivElement>(null)
  const exploreRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const main = exploreRef.current?.closest('main')
    if (!main || !restored) return
    const frame = requestAnimationFrame(() => { main.scrollTop = restored.scrollTop })
    return () => cancelAnimationFrame(frame)
  }, [restored])

  useEffect(() => {
    const main = exploreRef.current?.closest('main')
    if (!main) return
    const key = location.key
    const savePosition = () => {
      browseHistory.set(key, { filterTab, categories: selectedCategories, giftOnly, sortKey, page, scrollTop: main.scrollTop })
    }
    savePosition()
    const oldest = browseHistory.keys().next().value
    if (browseHistory.size > 30 && oldest !== undefined) browseHistory.delete(oldest)
    main.addEventListener('scroll', savePosition, { passive: true })
    main.addEventListener('click', savePosition, true)
    return () => {
      main.removeEventListener('scroll', savePosition)
      main.removeEventListener('click', savePosition, true)
    }
  }, [location.key, filterTab, selectedCategories, giftOnly, sortKey, page])

  const completedCount = allGroupBuys.filter((g) => g.status === '已完成').length

  function toggleCategory(cat: GroupBuyCategory) {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    )
    setPage(1)
  }

  function clearAllFilters() {
    setFilterTab('進行中')
    setSelectedCategories([])
    setGiftOnly(false)
    setPage(1)
  }

  const filtered: GroupBuy[] = (() => {
    let list = allGroupBuys.filter((g) => g.status !== '已取消')

    if (filterTab !== '全部') list = list.filter((g) => g.status === filterTab)
    if (selectedCategories.length > 0) {
      list = list.filter((g) => g.category.some((c) => selectedCategories.includes(c)))
    }

    if (giftOnly) list = list.filter((g) => !!g.gift.trim())

    return list.sort((a, b) => {
      if (sortKey === 'newest') return b.createdAt.getTime() - a.createdAt.getTime()
      if (sortKey === 'closest-to-goal') {
        return progressRank(a) - progressRank(b) ||
          b.currentAmount / b.threshold - a.currentAmount / a.threshold
      }
      return a.deadline.getTime() - b.deadline.getTime()
    })
  })()

  const visible = filtered.slice(0, page * PAGE_SIZE)
  const hasMore = visible.length < filtered.length

  useEffect(() => {
    const el = loaderRef.current
    if (!el || !hasMore) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      observer.disconnect()
      timer = setTimeout(() => setPage((p) => p + 1), 600)
    })
    observer.observe(el)
    return () => {
      observer.disconnect()
      clearTimeout(timer)
    }
  }, [page, filterTab, selectedCategories, giftOnly, sortKey, hasMore])

  function handleFilterTab(tab: FilterTab) {
    setFilterTab(tab)
    setPage(1)
  }

  const hasActiveFilters = selectedCategories.length > 0 || filterTab !== '進行中' || giftOnly

  return (
    <div className="explore" ref={exploreRef}>
      {showPhonePrompt && currentUser.isLoggedIn && !currentUser.phoneVerified && (
        <div className="soft-prompt">
          <div>
            <strong>完成手機驗證，才能加入或建立拼單</strong>
            <p>手機號碼不會被公開展示</p>
          </div>
          <button className="icon-button" aria-label="關閉手機驗證提示" onClick={() => setDismissedPrompt(location.key)}><Icon name="close" /></button>
        </div>
      )}

      <section className="explore-hero" aria-labelledby="explore-title">
        <div className="explore-hero__copy">
          <h1 id="explore-title">喜歡的商品，一起買更划算。</h1>
          <p>加入其他粉絲發起的拼單，找到想買的商品。</p>
          <div className="explore-hero__actions">
            <form role="search" aria-label="搜尋商品" className="search-form" onSubmit={(event) => {
              event.preventDefault()
              const query = String(new FormData(event.currentTarget).get('q') ?? '').trim()
              navigate(query ? '/search?' + new URLSearchParams({ q: query }) : '/search')
            }}>
              <input type="search" name="q" aria-label="搜尋商品" placeholder="輸入商品名稱" className="control" />
              <button type="submit" className="button button--secondary" aria-label="送出商品搜尋"><Icon name="search" size={18} /></button>
            </form>
            <Link to="/create-group-buy" className="button">發起拼單</Link>
          </div>
        </div>
        <div className="explore-hero__collage" aria-hidden="true">
          {heroImages.map((src) => <CatalogMedia key={src} src={src} />)}
        </div>
      </section>

      <section aria-labelledby="group-results">
        <div className="explore-heading">
          <h2 id="group-results">探索拼單</h2>
          <span role="status">{filtered.length} 筆拼單</span>
        </div>
        <div className="explore-filters">
          <div className="filter-row" role="group" aria-label="拼單狀態">
            <span className="filter-label" aria-hidden="true">狀態</span>
            <div className="filter-options" onFocus={revealFocusedFilter}>
              {FILTER_TABS.map((tab) => (
                <button key={tab} className="filter-button" aria-pressed={filterTab === tab} onClick={() => handleFilterTab(tab)}>
                  {tab}
                </button>
              ))}
            </div>
          </div>
          <div className="filter-row" role="group" aria-label="商品分類">
            <span className="filter-label" aria-hidden="true">分類</span>
            <div className="filter-options" onFocus={revealFocusedFilter}>
              <button className="filter-button" aria-pressed={!selectedCategories.length} onClick={() => { setSelectedCategories([]); setPage(1) }}>全部</button>
              {CATEGORY_OPTIONS.map((category) => (
                <button key={category} className="filter-button" aria-pressed={selectedCategories.includes(category)} onClick={() => toggleCategory(category)}>
                  {category}
                </button>
              ))}
            </div>
          </div>
          <div className="explore-filters__extras">
            <button type="button" className="filter-button" aria-pressed={giftOnly}
              onClick={() => { setGiftOnly(!giftOnly); setPage(1) }}>有贈品</button>
            <div className="explore-sort">
              <label htmlFor="explore-sort">排序</label>
              <select id="explore-sort" className="control" value={sortKey} onChange={(event) => { setSortKey(event.target.value as SortKey); setPage(1) }}>
                {Object.entries(sortLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
              </select>
            </div>
            {hasActiveFilters && visible.length > 0 && (
              <button className="text-button" onClick={clearAllFilters}>清除所有篩選</button>
            )}
          </div>
        </div>

        {visible.length === 0 ? (
          <EmptyState icon="bag" title={hasActiveFilters ? '沒有符合篩選條件的拼單' : '目前沒有進行中的拼單'}>
            {hasActiveFilters ? (
              <button className="button button--secondary" onClick={clearAllFilters}>清除所有篩選</button>
            ) : <Link to="/create-group-buy" className="button">發起拼單</Link>}
          </EmptyState>
        ) : (
          <div className="group-grid">
            {visible.map((g) => <GroupBuyCard key={g.id} groupBuy={g} />)}
          </div>
        )}

        {hasMore ? <div ref={loaderRef}><LoadingState message="載入更多拼單…" /></div>
          : visible.length > 0 && <p className="list-note">已顯示全部</p>}
      </section>

      {completedCount > 0 && <p className="explore-footer">已有 {completedCount} 筆成功完成的拼單</p>}
    </div>
  )
}
