import productImage from '../../assets/demo-products/photo-book.jpg'

interface ProductLinkMetadata {
  name?: string
  imageUrl?: string
  originalPrice?: number
}

const fixtures: Record<string, ProductLinkMetadata> = {
  '/full': { name: '2aN 唇釉（測試商品）', imageUrl: productImage, originalPrice: 499 },
  '/name-only': { name: '2aN 腮紅（測試商品）' },
  '/image-only': { imageUrl: productImage },
  '/broken-image': { name: '2aN 眼影（測試商品）', imageUrl: 'data:image/png;base64,YmFk' },
  '/slow': { name: '2aN 慢速回應（測試商品）', imageUrl: productImage, originalPrice: 499 },
}

function waitForFixture(delay: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted()
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', cancel)
      resolve()
    }, delay)
    function cancel() {
      window.clearTimeout(timer)
      reject(signal.reason)
    }
    signal.addEventListener('abort', cancel, { once: true })
  })
}

// The Demo resolves only these local fixtures. It never fetches the submitted URL.
export async function resolveProductLink(source: string, signal: AbortSignal): Promise<ProductLinkMetadata> {
  const url = new URL(source)
  const fixture = url.origin === 'https://demo.kabo.invalid' ? url.pathname : ''
  await waitForFixture(fixture === '/slow' ? 1200 : fixture === '/timeout' ? 700 : 180, signal)
  if (fixture === '/restricted') throw new Error('Fixture source restricted')
  if (fixture === '/timeout') throw new DOMException('Fixture timed out', 'TimeoutError')
  return Object.hasOwn(fixtures, fixture) ? fixtures[fixture] : {}
}
