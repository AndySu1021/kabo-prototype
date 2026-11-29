import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useGroupBuyStore } from '../../core/store/groupBuyStore'
import { searchProducts } from '../../core/utils/productSearch'
import ProductSearchCard from '../components/ProductSearchCard'
import EmptyState from '../components/EmptyState'
import Icon from '../components/Icon'

const STORAGE_KEY = 'kabo_recent_searches'
const HOT_KEYWORDS = ['2aN', 'H2H', 'BTS', 'aespa', '小卡套', 'NewJeans', '官方周邊', 'TWICE']

function loadRecent(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    return Array.isArray(stored) ? stored.filter((value): value is string => typeof value === 'string').slice(0, 10) : []
  } catch {
    return []
  }
}

function saveRecent(list: string[]) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 10))) } catch { /* Session state remains available. */ }
}

function rememberSearch(keyword: string, previous: string[]) {
  return [keyword, ...previous.filter((entry) => entry !== keyword)].slice(0, 10)
}

export default function SearchPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const allGroupBuys = useGroupBuyStore((s) => s.groupBuys)
  const inputRef = useRef<HTMLInputElement>(null)
  const submitted = params.get('q')?.trim() ?? ''
  const [draft, setDraft] = useState<string | null>(null)
  const query = draft ?? submitted
  const [searchedAt, setSearchedAt] = useState(Date.now)
  const [recentSearches, setRecentSearches] = useState(() => {
    const recent = loadRecent()
    return submitted ? rememberSearch(submitted, recent) : recent
  })

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => saveRecent(recentSearches), [recentSearches])

  const results = searchProducts(allGroupBuys, submitted, searchedAt)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const q = query.trim()
    if (!q) return
    submitSearch(q)
  }

  function submitSearch(q: string) {
    setDraft(null)
    setSearchedAt(Date.now())
    setParams({ q }, { replace: true })
    setRecentSearches((previous) => rememberSearch(q, previous))
  }

  function clearSearch() {
    setDraft(null)
    setParams({}, { replace: true })
    inputRef.current?.focus()
  }

  function removeRecent(keyword: string) {
    const updated = recentSearches.filter((r) => r !== keyword)
    setRecentSearches(updated)
  }

  function clearRecent() {
    setRecentSearches([])
  }

  return (
    <div className="search-page">
      <h1 className="page-title">搜尋商品</h1>
      {/* Search bar header */}
      <div className="search-bar">
        <button
          onClick={() => navigate(-1)}
          className="icon-button"
          aria-label="返回"
        >
          <Icon name="arrowLeft" />
        </button>
        <form onSubmit={handleSubmit} role="search" className="search-form">
          <div className="search-field">
            <input
              ref={inputRef}
              type="search"
              className="control"
              aria-label="搜尋商品、團名或發起人"
              value={query}
              onChange={(e) => e.target.value ? setDraft(e.target.value) : clearSearch()}
              placeholder="搜尋商品、團名或發起人"
            />
            {query && (
              <button
                type="button"
                aria-label="清除搜尋"
                onClick={clearSearch}
                className="icon-button search-field__clear"
              >
                <Icon name="close" size={17} />
              </button>
            )}
          </div>
          <button type="submit" className="button">
            搜尋
          </button>
        </form>
      </div>

      <div className="search-results">
        {!submitted ? (
          <>
            {/* Hot keywords */}
            <div>
              <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--kabo-color-text-primary)', margin: '0 0 10px' }}>熱門關鍵字</p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {HOT_KEYWORDS.map((kw) => (
                  <button
                    key={kw}
                    onClick={() => submitSearch(kw)}
                    className="filter-button search-keyword"
                  >
                    {kw}
                  </button>
                ))}
              </div>
            </div>

            {/* Recent searches */}
            {recentSearches.length > 0 && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--kabo-color-text-primary)', margin: 0 }}>最近搜尋</p>
                  <button onClick={clearRecent} className="text-button">全部清除</button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                  {recentSearches.map((r) => (
                    <div key={r} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--kabo-color-border-subtle)' }}>
                      <button
                        onClick={() => submitSearch(r)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 14, color: 'var(--kabo-color-text-primary)', padding: 0, textAlign: 'left' }}
                      >
                        {r}
                      </button>
                      <button className="icon-button" aria-label={`移除搜尋紀錄 ${r}`} onClick={() => removeRecent(r)}>
                        <Icon name="close" size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <p className="search-count" role="status">
              「{submitted}」找到 {results.length} 項商品
            </p>
            {results.length === 0 ? (
              <EmptyState icon="search" title={`找不到符合「${submitted}」的商品`} description="請試試其他關鍵字。">
                <button className="button button--secondary" onClick={clearSearch}>清除搜尋</button>
              </EmptyState>
            ) : (
              <ul className="product-search-grid">
                {results.map((result) => (
                  <ProductSearchCard key={`${result.groupBuy.id}:${result.product.id}`} result={result} />
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  )
}
