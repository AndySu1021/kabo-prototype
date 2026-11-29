const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const { mkdir } = require('node:fs/promises')
const { join } = require('node:path')
const checkGroupBuyCreation = require('./group-buy-creation-check.cjs')
const { chromium } = require(process.env.KABO_PLAYWRIGHT || 'playwright')

const base = 'http://127.0.0.1:5181/kabo-prototype/'
const preview = process.argv.includes('--preview')
const viteArgs = ['node_modules/vite/bin/vite.js', ...(preview ? ['preview'] : ['--bypass-lock']), '--host', '127.0.0.1', '--port', '5181', '--strictPort']
const server = spawn(process.execPath, viteArgs, {
  cwd: join(__dirname, '..'), stdio: 'inherit',
})

async function checkJoinGuidance(browser, screenshots) {
  for (const [size, viewport] of [
    ['mobile', { width: 390, height: 844 }],
    ['desktop', { width: 1440, height: 900 }],
  ]) {
    const context = await browser.newContext({ viewport, locale: 'zh-TW', timezoneId: 'Asia/Taipei' })
    try {
      const page = await context.newPage()
      page.setDefaultTimeout(5000)
      const go = (path) => page.goto(base + '#/' + path)
      const capture = (name) => page.screenshot({
        path: join(screenshots, size + '-join-' + name + '.png'), animations: 'disabled',
      })
      const button = (name) => page.getByRole('button', { name, exact: true })
      const summary = page.getByRole('complementary', { name: '拼單摘要' })
      const joinButton = button('加入拼單')
      const products = page.getByRole('region', { name: '可購買商品' })
      const progress = summary.getByRole('progressbar', { name: '拼單進度' })
      const record = page.getByRole('heading', { name: '我的選購紀錄' })
      const reviewButton = joinButton
      const expectFocused = async (locator) => assert.equal(
        await locator.evaluate(node => node === document.activeElement && node.matches(':focus-visible')), true,
      )
      const checkUnavailable = async (route, reason) => {
        await go(route)
        await summary.getByText(reason, { exact: true }).waitFor()
        assert.equal(await joinButton.count(), 0)
      }
      const full = '此拼單已滿額，暫停接受新買家。'
      const closed = '目前未開放加入拼單。'
      await checkUnavailable('group-buy/gb003', full)
      await checkUnavailable('group-buy/gb004', closed)
      await go('')
      const trial = page.getByRole('article').filter({ hasText: '2aN × H2H 小卡拼單（試用）' })
      assert.equal(await trial.getByText('滿額禮 · H2H 聯名小卡包（1 包）', { exact: true }).count(), 0)
      assert.match(await trial.innerText(), /還差 NT\$559[\s\S]*NT\$740 \/ NT\$1,299[\s\S]*2 人參與/)
      await trial.getByRole('link', { name: '2aN × H2H 小卡拼單（試用）' }).click()
      await summary.getByText('活動滿額禮歸發起人', { exact: true }).waitFor()
      await page.waitForFunction(() => [...document.images].some((image) =>
        image.src.includes('photocard-pack') && image.naturalWidth > 0))
      await capture('trial-guest')
      await go('group-buy/gb002')
      assert.equal(await joinButton.isEnabled(), false)
      const guestProduct = products.getByRole('checkbox', { name: 'FESTA 寫真冊', exact: true })
      await guestProduct.check()
      const guestQuantity = products.getByRole('spinbutton', { name: 'FESTA 寫真冊 數量' })
      await guestQuantity.fill('2')
      await joinButton.click()
      await page.goBack()
      assert.equal(await guestQuantity.inputValue(), '2')
      await joinButton.click()
      await page.getByLabel('電子郵件', { exact: true }).fill('buyer@example.com')
      await page.getByLabel('密碼', { exact: true }).fill('Demo1234')
      await button('登入').click()
      await page.waitForURL(/gb002$/)
      const resumed = page.getByRole('dialog', { name: '確認參與拼單' })
      await resumed.getByText('NT$2,160', { exact: true }).waitFor()
      assert.equal(await record.count(), 0)
      await page.keyboard.press('Escape')
      assert.equal(await guestQuantity.inputValue(), '2')

      await go('group-buy/gb001')
      await products.getByRole('checkbox', { name: '四色眼影盤｜冷粉棕', exact: true }).check()
      await products.getByText('加上你的品項，預計達標', { exact: true }).waitFor()
      await reviewButton.click()
      const trialReview = page.getByRole('dialog')
      assert.match(await trialReview.innerText(), /NT\$580[\s\S]*NT\$590[\s\S]*NT\$1,330/)
      await capture('trial-review')
      await trialReview.getByRole('button', { name: '確認加入', exact: true }).click()
      await button('返回拼單詳情').click()
      await record.waitFor()
      assert.match(await progress.getAttribute('aria-valuetext'), /100%，已達標/)

      await checkUnavailable('group-buy/gb003', full)
      await capture('full')
      await checkUnavailable('group-buy/gb004', closed)
      await capture('closed')
      await go('group-buy/gb002')
      await progress.waitFor()
      await capture('entry')
      const first = products.getByRole('checkbox', { name: 'FESTA 寫真冊', exact: true })
      await first.uncheck()
      await first.focus()
      await page.keyboard.press('Tab')
      await page.keyboard.press('Shift+Tab')
      await expectFocused(first)
      const estimate = products.locator('.product-picker__estimate')
      const impact = estimate.getByText(/^加上你的品項/)
      assert.equal(await impact.count(), 0)
      await page.keyboard.press('Space')
      const quantity = products.getByRole('spinbutton', { name: 'FESTA 寫真冊 數量' })
      assert.equal(await quantity.inputValue(), '1')
      await estimate.getByText('NT$1,080', { exact: true }).waitFor()
      await impact.filter({ hasText: '加上你的品項，預計還差 NT$400' }).waitFor()
      await estimate.scrollIntoViewIfNeeded()
      await capture('estimate')
      await quantity.fill('0')
      assert.equal(await impact.count(), 0)
      assert.equal(await reviewButton.isEnabled(), false)
      await quantity.fill('8')
      await estimate.getByText('NT$8,640', { exact: true }).waitFor()
      await impact.filter({ hasText: '加上你的品項，預計達標' }).waitFor()
      if (size === 'mobile') {
        const last = products.getByRole('checkbox', { name: '刺繡貼片組', exact: true })
        await last.check()
        const lastQuantity = products.getByRole('spinbutton', { name: '刺繡貼片組 數量' })
        await lastQuantity.evaluate((field) => field.scrollIntoView({ block: 'center' }))
        assert.equal(await lastQuantity.evaluate((field) => {
          const bar = document.querySelector('.product-picker__summary--join')
          return field.getBoundingClientRect().bottom <= bar.getBoundingClientRect().top
        }), true)
        assert.equal(await products.locator('.product-picker__summary--join').evaluate((bar) => {
          const nav = document.querySelector('.primary-nav')
          return bar.getBoundingClientRect().bottom <= nav.getBoundingClientRect().top + 1
        }), true)
        await capture('sticky')
        await last.uncheck()
      }
      await capture('target')
      await reviewButton.focus()
      await page.keyboard.press('Enter')
      const dialog = page.getByRole('dialog')
      await dialog.getByText('NT$9,600', { exact: true }).first().waitFor()
      assert.equal(await record.count(), 0)
      await capture('review')
      await page.keyboard.press('Escape')
      await page.waitForFunction(() => document.activeElement?.textContent === '加入拼單')
      await expectFocused(reviewButton)
      assert.equal(await quantity.inputValue(), '8')
      await page.keyboard.press('Enter')
      const confirm = dialog.getByRole('button', { name: '確認加入', exact: true })
      await page.keyboard.press('Tab')
      await expectFocused(confirm)
      await page.keyboard.press('Enter')
      const success = page.getByRole('dialog', { name: '成功加入拼單' })
      await success.getByText('8 件', { exact: true }).waitFor()
      await success.getByText('NT$8,640', { exact: true }).waitFor()
      assert.match(await success.getByRole('link', { name: '聯繫發起人' }).getAttribute('href'), /gb002__u003/)
      await capture('success')
      if (size === 'mobile') {
        await success.getByRole('link', { name: '聯繫發起人' }).click()
        await page.waitForURL(/chat\?room=gb002__u003$/)
        await page.getByLabel('輸入訊息', { exact: true }).waitFor()
        await go('group-buy/gb002')
      } else await button('返回拼單詳情').click()
      await record.waitFor()
      await progress.waitFor()
      assert.match(await progress.getAttribute('aria-valuetext'), /100%，已達標/)
      assert.equal(await joinButton.count(), 0)
      await button('修改品項').click()
      await button('檢視修改明細').click()
      await dialog.getByRole('button', { name: '儲存品項', exact: true }).waitFor()
      assert.equal(await dialog.getByRole('button', { name: '確認加入', exact: true }).count(), 0)
      console.log(size + ' join guidance: login, keyboard focus and confirmation, original-price projection, full/closed and modification')
    } finally {
      await context.close()
    }
  }
}

async function checkSupportFlows(browser) {
  const screenshots = join(__dirname, '..', '..', 'artifacts', 'phase4')
  await mkdir(screenshots, { recursive: true })
  for (const [size, width, height] of [['mobile', 390, 844], ['desktop', 1440, 900]]) {
    const context = await browser.newContext({ viewport: { width, height }, locale: 'zh-TW', timezoneId: 'Asia/Taipei' })
    try {
      const page = await context.newPage()
      page.setDefaultTimeout(5000)
      const go = (path) => page.goto(base + '#/' + path)
      const button = (name, scope = page) => scope.getByRole('button', { name, exact: true })
      const link = (name, scope = page) => scope.getByRole('link', { name, exact: true })
      const capture = (name) => page.screenshot({ path: join(screenshots, size + '-' + name + '.png'), animations: 'disabled' })
      const noOverflow = async () => assert.equal(await page.locator('main').evaluate((node) =>
        node.scrollWidth <= node.clientWidth && document.documentElement.scrollWidth <= innerWidth), true)
      const login = async (account) => {
        await go('login')
        await page.getByLabel('電子郵件', { exact: true }).fill(account + '@example.com')
        await page.getByLabel('密碼', { exact: true }).fill('Demo1234')
        await button('登入').click()
        await page.waitForURL(/#\/$/)
      }

      await go('group-buy/gb001')
      const organizer = link('查看 王小明 的公開個人頁面')
      await organizer.focus()
      await page.keyboard.press('Enter')
      await page.waitForURL(/organizer\/u001$/)
      const profile = page.locator('.organizer-page')
      const history = profile.getByRole('region', { name: '公開拼單紀錄' })
      await profile.getByRole('heading', { name: '王小明' }).waitFor()
      await profile.getByText('手機已驗證 · 2023 年加入 KABO', { exact: true }).waitFor()
      assert.equal(await history.getByRole('article').count(), 1)
      assert.doesNotMatch(await profile.innerText(), /@example\.com|09\d{8}|陳小花|周子晴|發起人管理/)
      await noOverflow()
      await capture('public-profile')
      await go('organizer/exol-seller')
      await page.getByText('目前沒有公開拼單', { exact: true }).waitFor()
      await go('organizer/unknown')
      await page.getByText('找不到這位發起人', { exact: true }).waitFor()

      await login('test')
      await go('notifications')
      const below = page.locator('.notification-row[data-type="group_below_threshold"]')
      const ordered = page.locator('.notification-row[data-type="group_ordered"]')
      assert.equal(await below.getAttribute('data-unread'), 'true')
      assert.equal(await ordered.getAttribute('data-unread'), 'true')
      assert.deepEqual(await page.locator('.notification-row').evaluateAll((rows) => rows.map((row) => row.dataset.type)),
        ['group_below_threshold', 'group_ordered'])
      await capture('notifications')
      await below.click()
      await page.waitForURL(/group-buy\/gb004$/)
      await page.locator('.detail-eyebrow').getByText('已截止', { exact: true }).waitFor()
      assert.equal(await button('退出拼單').count(), 0)
      assert.equal(await button('修改品項').count(), 0)
      await go('notifications')
      assert.equal(await below.getAttribute('data-unread'), 'false')
      await ordered.focus()
      await page.keyboard.press('Enter')
      await page.waitForURL(/group-buy\/gb006$/)
      await page.locator('.detail-eyebrow').getByText('已下單', { exact: true }).waitFor()
      await go('notifications')
      assert.equal(await ordered.getAttribute('data-unread'), 'false')

      await go('my-group-buys')
      await button('我參與的').click()
      await page.getByText('4 / 5', { exact: true }).waitFor()
      const myCard = page.getByRole('article').filter({ has: link('2aN × H2H 小卡拼單（試用）') })
      await myCard.getByText('已選 1 件', { exact: true }).waitFor()
      await myCard.getByText('預計商品款 NT$380', { exact: true }).waitFor()
      await link('查看參與明細', myCard).click()
      await page.waitForFunction(() => document.activeElement.id === 'participation')
      await button('退出拼單').click()
      await page.getByRole('dialog').getByText(/付款、退款及交貨/).waitFor()
      await page.keyboard.press('Escape')
      await link('開啟聊天室').click()
      const summary = page.getByRole('region', { name: '聊天拼單摘要' })
      await summary.getByText('對應選購 · 1 件 · 原價小計 NT$390', { exact: true }).waitFor()
      await summary.getByText('查看選購品項', { exact: true }).click()
      await summary.getByText('水光唇釉｜玫瑰奶茶 × 1', { exact: true }).waitFor()
      assert.equal(await summary.getByText(/蜜桃粉/).count(), 0)
      await summary.locator('img').evaluate((image) => image.decode())
      assert.equal(await link('2aN × H2H 小卡拼單（試用）', summary).getAttribute('href'), '#/group-buy/gb001')
      await capture('chat-summary')
      await noOverflow()
      if (size === 'mobile') {
        await page.setViewportSize({ width: 390, height: 420 })
        const composer = page.getByLabel('輸入訊息', { exact: true })
        await composer.focus()
        assert.ok(await composer.evaluate((node) => node.getBoundingClientRect().bottom <= innerHeight))
        for (const testWidth of [320, 375, 430, 768, 1024]) {
          await page.setViewportSize({ width: testWidth, height })
          await noOverflow()
        }
        await page.setViewportSize({ width, height })
      }

      await login('seller')
      await go('my-group-buys')
      await page.getByText('1 / 3', { exact: true }).waitFor()
      await page.getByText('有效參與 2 人', { exact: true }).waitFor()
      await link('管理拼單').click()
      await page.waitForFunction(() => document.activeElement.id === 'management')
      if (size === 'desktop') {
        await link('複製拼單').click()
        await page.locator('#group-title').fill('複製驗收拼單')
        await page.locator('#group-deadline').fill('2099-01-10T18:00')
        await button('下一步').click()
        await button('下一步').click()
        await page.getByText('補充說明（選填）', { exact: true }).click()
        assert.match(await page.locator('#group-note').inputValue(), /湊蝦皮商城/)
        await button('發布拼單').click()
        await page.getByRole('heading', { name: '複製驗收拼單', exact: true }).waitFor()
        await go('group-buy/gb001')
        await page.locator('.detail-eyebrow').getByText('進行中', { exact: true }).waitFor()
      }
      await button('移除 周子晴').click()
      await page.getByRole('dialog').getByText(/付款、退款及交貨/).waitFor()
      await page.keyboard.press('Escape')
      await button('截止拼單').click()
      await button('確定截止').click()
      await button('標記已下單').click()
      await button('確定已下單').click()
      if (size === 'mobile') {
        await button('標記完成').click()
        await page.getByRole('dialog').getByText(/付款、退款及交貨/).waitFor()
        await button('確定完成').click()
      } else {
        await button('取消拼單').click()
        const dialog = page.getByRole('dialog')
        await dialog.getByText(/付款、退款及交貨/).waitFor()
        await dialog.getByText(/第三方商店取消訂單/).waitFor()
        await capture('cancel-ordered')
        await button('確定取消').click()
      }

      await login('test')
      await go('chat?room=gb001__u002')
      await page.getByText(size === 'mobile' ? '拼單已完成，聊天室僅供閱覽。' : '拼單已取消，聊天室僅供閱覽。', { exact: true }).waitFor()
      assert.equal(await page.getByLabel('輸入訊息', { exact: true }).count(), 0)
      await capture('readonly-chat')
      await go('organizer/u001')
      const completed = profile.locator('dl > div').filter({ hasText: '已完成發起拼單' })
      assert.equal(await completed.locator('dd').textContent(), size === 'mobile' ? '1 筆' : '0 筆')
      assert.equal(await history.getByRole('article').count(), 1)
      if (size === 'desktop') assert.equal(await history.getByText('2aN × H2H 小卡拼單（試用）', { exact: true }).count(), 0)
      await go('organizer/u002')
      await page.getByText('找不到這位發起人', { exact: true }).waitFor()

      await login('buyer')
      await go('chat?room=gb001__u002')
      assert.equal(await summary.count(), 0)
      await go('group-buy/gb001?view=management')
      assert.equal(await page.getByRole('region', { name: '發起人管理' }).count(), 0)
      await go('group-buy/gb002?product=pvc-set')
      await button('加入拼單').click()
      const review = page.getByRole('dialog', { name: '確認參與拼單' })
      await review.waitFor()
      await page.evaluate(async () => {
        const { useGroupBuyStore } = await import('/kabo-prototype/src/core/store/groupBuyStore.ts')
        useGroupBuyStore.setState(({ groupBuys }) => ({
          groupBuys: groupBuys.map((group) => group.id === 'gb002' ? { ...group, currentAmount: group.threshold } : group),
        }))
      })
      await review.getByText('此拼單已滿額，暫停接受新買家。', { exact: true }).waitFor()
      assert.equal(await button('確認加入', review).isEnabled(), false)
      assert.equal(await page.getByRole('heading', { name: '我的選購紀錄' }).count(), 0)
      await page.evaluate(async () => {
        const { useGroupBuyStore } = await import('/kabo-prototype/src/core/store/groupBuyStore.ts')
        useGroupBuyStore.setState(({ groupBuys }) => ({
          groupBuys: groupBuys.map((group) => group.id === 'gb002' ? { ...group, status: '已截止' } : group),
        }))
      })
      await review.getByText('目前未開放加入拼單。', { exact: true }).waitFor()
      assert.equal(await button('確認加入', review).isEnabled(), false)
      await page.keyboard.press('Escape')
      await login('seller')
      await page.evaluate(async () => {
        const { useGroupBuyStore } = await import('/kabo-prototype/src/core/store/groupBuyStore.ts')
        useGroupBuyStore.setState(({ groupBuys }) => ({
          groupBuys: [...groupBuys, ...groupBuys.slice(0, 3).map((group, index) =>
            ({ ...group, id: 'quota-fixture-' + index, sellerId: 'u001', status: '進行中', deadline: new Date(Date.now() + 60_000) }))],
        }))
      })
      await link('發起', page.getByRole('navigation', { name: '主導覽' })).click()
      await page.getByText('已達拼單上限', { exact: true }).waitFor()
      await button('前往我的拼單').click()
      await page.getByRole('heading', { name: '我的拼單', exact: true }).waitFor()

      await go('organizer/once-seller')
      const contrasts = await page.locator('.organizer-page').evaluate((node) => {
        const root = getComputedStyle(document.documentElement)
        function luminance(color) {
          const channels = color.slice(1).match(/../g).map((value) => parseInt(value, 16) / 255)
          const levels = channels.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
          return levels[0] * 0.2126 + levels[1] * 0.7152 + levels[2] * 0.0722
        }
        const value = (key) => luminance(root.getPropertyValue('--kabo-color-' + key).trim())
        const ratio = ([first, second]) => {
          const [bright, dark] = [value(first), value(second)].sort((a, b) => b - a)
          return (bright + 0.05) / (dark + 0.05)
        }
        return {
          text: [
            ['bg-surface', 'brand-primary'], ['brand-subtle', 'brand-primary'], ['brand-accent', 'text-primary'],
            ['bg-canvas', 'text-primary'], ['bg-surface', 'text-secondary'], ['status-success-bg', 'status-success'],
            ['status-warning-bg', 'status-warning'], ['status-danger-bg', 'status-danger'],
            ['status-info-bg', 'status-info'], ['status-neutral-bg', 'status-neutral'],
          ].map(ratio),
          controls: [['bg-surface', 'focus-ring'], ['bg-surface', 'border-control']].map(ratio),
          visiblePrimaryColor: getComputedStyle(node.querySelector('h1')).color,
        }
      })
      assert.equal(contrasts.visiblePrimaryColor, 'rgb(37, 34, 56)')
      assert.ok(Math.min(...contrasts.text) >= 4.5, JSON.stringify(contrasts))
      assert.ok(Math.min(...contrasts.controls) >= 3, JSON.stringify(contrasts))
      await page.reload()
      await login('test')
      await go('notifications')
      assert.deepEqual(await page.locator('.notification-row').evaluateAll((rows) => rows.map((row) => row.dataset.type)),
        ['group_below_threshold', 'group_ordered'])
      console.log(size + ' support: profiles, private role actions, notifications and read state, chat summary and read-only, settlement reminders')
    } finally {
      await context.close()
    }
  }
}

async function main() {
  for (let attempt = 0; !await fetch(base).then((r) => r.ok).catch(() => false); attempt++) {
    if (attempt === 40) throw new Error('Vite startup failed')
    await new Promise((resolve) => setTimeout(resolve, 150))
  }
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    const context = await browser.newContext({ locale: 'zh-TW', timezoneId: 'Asia/Taipei' })
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    const errors = []
    const screenshots = join(__dirname, '..', '..', 'artifacts', 'design-implementation')
    await mkdir(screenshots, { recursive: true })
    const capture = (name) => page.screenshot({ path: join(screenshots, name + '.png'), animations: 'disabled' })
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    const go = async (path) => {
      await page.goto(base + '#/' + path)
      await page.locator('#main-content').waitFor()
    }
    const button = (name) => page.getByRole('button', { name, exact: true })
    const label = (name) => page.getByLabel(name, { exact: true })
    const dialog = () => page.getByRole('dialog', { includeHidden: false })
    await go('')
    await page.getByRole('heading', { name: '探索拼單' }).waitFor()

    if (preview) {
      await page.getByRole('img', { name: 'KABO' }).waitFor()
      await go('group-buy/gb002?product=pvc-set')
      await page.getByRole('heading', { name: /BTS FESTA/ }).waitFor()
      const assets = await page.evaluate(() => Promise.all(
        [document.querySelector('link[rel=icon]').href, document.querySelector('link[rel=stylesheet]').href,
          ...[...document.images].map((image) => image.src),
        ].map(async (url) => ({ url, ok: (await fetch(url)).ok })),
      ))
      assert.deepEqual(assets.filter((asset) => !asset.ok || !asset.url.includes('/kabo-prototype/')), [])
      await go('organizer/u001')
      await page.getByRole('heading', { name: '王小明', exact: true }).waitFor()
      await page.getByRole('region', { name: '公開拼單紀錄' }).waitFor()
      assert.deepEqual(errors, [])
      console.log('Production preview: /kabo-prototype/, hash deep links, public profile, CSS, icon and images')
      await checkGroupBuyCreation(browser, base, { preview })
      return
    }

    await checkGroupBuyCreation(browser, base, { preview })
    await checkJoinGuidance(browser, screenshots)
    await checkSupportFlows(browser)
    for (const width of [320, 360, 375, 390, 430, 640, 768, 1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: 844 })
      for (const path of ['', 'search?q=PVC', 'group-buy/gb001', 'favorites', 'login', 'organizer/u001', 'notifications', 'my-group-buys']) {
        await go(path)
        const viewport = await page.evaluate(() => ({
          root: document.documentElement.scrollWidth,
          main: document.querySelector('main').scrollWidth,
          width: window.innerWidth,
        }))
        assert.ok(viewport.root <= width && viewport.main <= width, JSON.stringify({ path, width, viewport }))
      }
    }
    console.log('10 viewports × 8 routes: no horizontal page overflow')
    await go('')
    await capture('desktop-explore')
    await page.setViewportSize({ width: 390, height: 844 })
    await capture('mobile-explore')
    const statusFilters = page.getByRole('group', { name: '拼單狀態' })
    const categoryFilters = page.getByRole('group', { name: '商品分類' })
    await statusFilters.getByRole('button', { name: '已截止' }).click()
    await categoryFilters.getByRole('button', { name: '美妝保養' }).click()
    const noResult = page.getByText('沒有符合篩選條件的拼單')
    await noResult.waitFor()
    await categoryFilters.getByRole('button', { name: '官方周邊' }).click()
    assert.equal(await noResult.count(), 0)
    await button('清除所有篩選').click()
    assert.equal(await statusFilters.getByRole('button', { name: '進行中' }).getAttribute('aria-pressed'), 'true')
    const sort = label('排序')
    const cards = page.locator('.group-card__title a')
    const cardIds = () => cards.evaluateAll((links) => links.map((link) => link.hash.split('/').at(-1)))
    assert.deepEqual((await cardIds()).slice(0, 3), ['gb001', 'gb002', 'gb003'])
    await sort.selectOption('closest-to-goal')
    assert.deepEqual((await cardIds()).slice(0, 3), ['gb002', 'gb001', 'gb003'])
    await sort.selectOption('newest')
    assert.deepEqual((await cardIds()).slice(0, 3), ['gb001', 'gb002', 'gb003'])
    const thirdCard = cards.nth(2)
    await thirdCard.scrollIntoViewIfNeeded()
    const previousScroll = await page.locator('main').evaluate((main) => main.scrollTop)
    assert.ok(previousScroll > 0)
    await thirdCard.click()
    await button('返回上一頁').click()
    await page.waitForFunction((scroll) => Math.abs(document.querySelector('main').scrollTop - scroll) <= 2, previousScroll)
    await sort.selectOption('closest-to-goal')
    await categoryFilters.getByRole('button', { name: '美妝保養' }).click()
    await cards.first().click()
    await button('返回上一頁').click()
    assert.equal(await sort.inputValue(), 'closest-to-goal')
    assert.deepEqual(await cardIds(), ['gb001'])
    const mobileNav = page.getByRole('navigation', { name: '主導覽' })
    assert.deepEqual(await mobileNav.getByRole('link').allTextContents(), ['探索', '我的拼單', '發起', '訊息', '我的'])
    await page.getByRole('link', { name: '通知', exact: true }).waitFor()
    await go('search?q=PVC')
    await page.getByText('開放加入', { exact: true }).waitFor()
    await page.locator('.product-search-card').first().getByText('NT$765', { exact: true }).waitFor()
    await page.locator('.product-search-card a').first().click()
    await page.locator('[data-focused-product]').getByText('NT$765', { exact: true }).waitFor()
    const qty = page.getByRole('spinbutton', { name: /PVC/ })
    assert.equal(await qty.inputValue(), '1')
    await qty.fill('2')
    await button('加入拼單').click()
    await label('電子郵件').fill('buyer@example.com')
    await label('密碼').fill('Demo1234')
    await button('登入').click()
    await page.waitForURL(/gb002\?product=pvc-set$/)
    await dialog().getByRole('heading', { name: '確認參與拼單' }).waitFor()
    await capture('mobile-participation')
    assert.match(await dialog().innerText(), /NT\$1,530/)
    assert.match(await dialog().innerText(), /NT\$1,700/)
    assert.equal(await page.evaluate(() => document.activeElement.textContent), '返回修改')
    await page.keyboard.press('Shift+Tab')
    assert.equal(await page.evaluate(() => document.activeElement.textContent), '確認加入')
    await page.keyboard.press('Escape')
    assert.equal(await qty.inputValue(), '2')
    await button('加入拼單').click()
    await context.setOffline(true)
    await dialog().getByText('連線恢復後即可確認，已保留你的選購內容。').waitFor()
    assert.equal(await button('確認加入').isEnabled(), false)
    await context.setOffline(false)
    await button('確認加入').click()
    await button('返回拼單詳情').click()
    await page.getByRole('heading', { name: '我的選購紀錄' }).waitFor()
    await button('修改品項').click()
    await qty.fill('1')
    await button('檢視修改明細').click()
    await button('儲存品項').click()
    await page.getByRole('link', { name: '開啟聊天室' }).click()
    const composer = label('輸入訊息')
    await composer.fill('已確認選購品項。')
    await context.setOffline(true)
    await button('傳送訊息').click()
    await page.getByRole('alert').filter({ hasText: '傳送失敗' }).waitFor()
    assert.equal(await composer.inputValue(), '已確認選購品項。')
    await context.setOffline(false)
    await button('重試').click()
    assert.equal(await page.getByRole('log').getByText('已確認選購品項。').count(), 1)
    await go('group-buy/gb002')
    await button('退出拼單').click()
    await button('確定退出').click()
    await page.getByRole('link', { name: '查看聊天紀錄' }).click()
    await page.getByText('買家已退出拼單，聊天室僅供閱覽。').waitFor()
    await page.getByRole('region', { name: '聊天拼單摘要' }).getByText('原選購 · 1 件 · 原價小計 NT$850', { exact: true }).waitFor()
    assert.equal(await composer.count(), 0)
    console.log('search → login → preselection → join → edit → offline chat retry → exit')

    await go('my-group-buys')
    await page.getByRole('link', { name: '建立拼單', exact: true }).click()
    await button('下一步').click()
    await page.waitForFunction(() => document.activeElement.id === 'group-title')
    await page.locator('#group-title').fill('KABO 驗收拼單')
    await page.getByRole('navigation').getByRole('link', { name: '探索' }).click()
    await dialog().getByRole('heading', { name: '尚未儲存變更' }).waitFor()
    await button('繼續編輯').click()
    await dialog().waitFor({ state: 'hidden' })
    assert.equal(await page.locator('#group-title').inputValue(), 'KABO 驗收拼單')
    const unloading = page.waitForEvent('dialog', { predicate: (prompt) => prompt.type() === 'beforeunload' })
    await page.evaluate(() => setTimeout(() => window.location.reload(), 0))
    await (await unloading).dismiss()
    assert.equal(await page.locator('#group-title').inputValue(), 'KABO 驗收拼單')
    await button('官方周邊').click()
    await page.locator('#group-goal').fill('無')
    await label('滿額門檻（NT$）').fill('100')
    await button('下一步').click()
    const product = page.getByRole('group', { name: '商品 1', exact: true })
    await product.getByLabel('商品名稱').click()
    await product.getByLabel('商品名稱').fill('測試超長商品名稱'.repeat(5))
    assert.equal(await product.locator('input[type=text]').inputValue(), '測試超長商品名稱'.repeat(5))
    await product.getByLabel('原價（NT$）').fill('10.05')
    assert.equal(await product.locator('input[type=number]').inputValue(), '10.05')
    await page.getByRole('radio', { name: '每件固定折抵' }).check()
    await label('折抵金額（NT$）').fill('10.05')
    await button('下一步').click()
    await page.getByText('每件商品折後單價至少須為 NT$1。').waitFor()
    await label('折抵金額（NT$）').fill('5.02')
    await button('下一步').click()
    await button('發布拼單').dblclick()
    await page.getByRole('heading', { name: 'KABO 驗收拼單' }).waitFor()
    const created = page.url()
    assert.equal(await page.getByRole('link', { name: '編輯拼單' }).count(), 0)
    await go('edit-group-buy/' + new URL(created).hash.split('/').at(-1))
    await page.getByText('找不到這個頁面', { exact: true }).waitFor()
    await page.goto(created)
    await page.getByRole('checkbox', { name: /測試超長商品/ }).check()
    await button('加入拼單').click()
    assert.match(await dialog().innerText(), /NT\$5\.03/)
    await button('確認加入').click()
    await dialog().getByRole('heading', { name: '成功加入拼單' }).waitFor()
    assert.equal(await dialog().getByRole('link', { name: '聯繫發起人' }).count(), 0)
    await button('返回拼單詳情').click()
    await page.getByRole('heading', { name: '我的選購紀錄' }).waitFor()
    assert.equal(await page.getByRole('link', { name: '開啟聊天室' }).count(), 0)
    await button('依商品查看').click()
    const management = page.getByRole('region', { name: '發起人管理' })
    const total = management.getByText('原價合計 NT$10.05', { exact: true })
    await total.waitFor()
    await total.scrollIntoViewIfNeeded()
    await capture('phase3-product-summary')
    await page.evaluate(() => { navigator.clipboard.writeText = async (value) => { window.copiedOrder = value } })
    await button('複製商品清單').click()
    await management.getByText('已複製商品清單。', { exact: true }).waitFor()
    assert.match(await page.evaluate(() => window.copiedOrder), /原價合計 NT\$10\.05/)
    await page.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error('Clipboard denied') } })
    await button('複製商品清單').click()
    assert.match(await management.getByRole('textbox').inputValue(), /× 1.+單件原價 NT\$10\.05.*小計 NT\$10\.05/)

    await go('my-group-buys')
    await page.getByText('1 / 3', { exact: true }).waitFor()
    await button('我參與的').click()
    await page.getByText('1 / 5', { exact: true }).waitFor()
    await page.goto(created)
    await button('截止拼單').click()
    await button('確定截止').click()
    await button('標記已下單').click()
    await page.getByText('目前尚未達到滿額門檻，請確認仍要標記已下單。').waitFor()
    await button('確定已下單').click()
    assert.equal(await button('重新開啟').count(), 0)
    await go('my-group-buys')
    await page.getByText('0 / 3', { exact: true }).waitFor()
    await button('我參與的').click()
    await page.getByText('0 / 5', { exact: true }).waitFor()
    console.log('form errors, dirty navigation, fixed offer, self-purchase and order quota release')

    await go('')
    await button('分享 2aN × H2H 小卡拼單（試用）').click()
    await page.getByRole('link', { name: '分享到 LINE' }).waitFor()
    await page.getByRole('link', { name: '分享到 X' }).waitFor()
    await page.evaluate(() => {
      navigator.clipboard.writeText = () => Promise.reject(new Error('Clipboard denied in regression test'))
    })
    await button('複製連結').click()
    await page.getByText('請手動複製已選取的連結').waitFor()
    assert.equal(await page.evaluate(() => document.activeElement.selectionStart === 0 &&
      document.activeElement.selectionEnd === document.activeElement.value.length), true)
    await page.keyboard.press('Escape')
    await button('收藏 2aN × H2H 小卡拼單（試用）').click()
    await go('favorites')
    await page.getByRole('link', { name: /2aN × H2H 小卡拼單/ }).waitFor()
    await go('missing-page')
    await page.getByRole('link', { name: '返回探索' }).waitFor()

    async function login(account) {
      await go('login')
      await label('電子郵件').fill(account + '@example.com')
      await label('密碼').fill('Demo1234')
      await button('登入').click()
      await page.waitForURL(/#\/$/)
    }

    await login('seller')
    await go('edit-group-buy/gb001?section=products')
    await page.getByText('找不到這個頁面', { exact: true }).waitFor()
    await go('group-buy/gb001')
    assert.equal(await page.getByRole('link', { name: '編輯拼單' }).count(), 0)
    await button('截止拼單').click()
    await button('返回').last().click()
    await button('截止拼單').click()
    await button('確定截止').click()
    await button('移除 陳小花').click()
    await button('確定移除').click()
    assert.equal(await button('重新開啟').count(), 0)
    await button('標記已下單').waitFor()
    await login('test')
    await go('notifications')
    await page.getByText('你被移出拼單', { exact: true }).click()
    await page.getByRole('link', { name: '查看聊天紀錄' }).click()
    await page.getByText('買家已被移出拼單，聊天室僅供閱覽。').waitFor()
    await page.getByRole('region', { name: '聊天拼單摘要' }).getByText('原選購 · 1 件 · 原價小計 NT$390', { exact: true }).waitFor()
    assert.equal(await composer.count(), 0)
    await go('notifications')
    await button('全部標為已讀').click()
    assert.equal(await page.getByText('未讀', { exact: true }).count(), 0)
    console.log('published conditions locked, close, remove and notifications')

    await login('seller')
    await go('group-buy/gb001')
    await button('依商品查看').click()
    await page.getByText('原價合計 NT$350', { exact: true }).waitFor()
    await button('取消拼單').click()
    await button('確定取消').click()
    await dialog().getByRole('link', { name: '複製並重新發起' }).click()
    assert.equal(await page.locator('#group-title').inputValue(), '2aN × H2H 小卡拼單（試用）')
    assert.equal(await page.locator('#group-deadline').inputValue(), '')
    await capture('phase3-copy-draft')
    await button('下一步').click()
    await page.getByText('請選擇截止時間', { exact: true }).waitFor()
    const futureDate = await page.locator('#group-deadline').getAttribute('min')
    const localDeadline = await page.evaluate((date) => {
      const next = new Date(date)
      next.setDate(next.getDate() + 1)
      return new Date(next.getTime() - next.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
    }, futureDate)
    await page.locator('#group-deadline').fill(localDeadline)
    await button('下一步').click()
    await page.getByRole('heading', { name: '2／3 加入可選商品' }).waitFor()
    const firstCopy = page.getByRole('group', { name: '商品 1', exact: true })
    assert.equal(await firstCopy.getByLabel('商品名稱').inputValue(), '水光唇釉｜玫瑰奶茶')
    assert.ok(await firstCopy.getByLabel('商品名稱').getAttribute('id').then((id) => !id.includes('lip-tint')))
    await button('下一步').click()
    await button('發布拼單').click()
    await page.waitForURL(/#\/group-buy\/[a-f0-9-]{36}$/)
    const copiedUrl = page.url()
    await page.getByText('共 0 人參與', { exact: true }).waitFor()
    assert.equal(await page.getByRole('region', { name: '發起人管理' }).getByText('目前沒有有效選購。').count(), 1)
    await go('group-buy/gb001')
    await page.getByRole('heading', { name: '2aN × H2H 小卡拼單（試用）' }).waitFor()
    assert.equal(await page.locator('.detail-eyebrow').getByText('已取消', { exact: true }).count(), 1)
    await login('buyer')
    await page.goto(copiedUrl)
    assert.equal(await page.getByRole('region', { name: '發起人管理' }).count(), 0)
    await go('create-group-buy?copy=gb001')
    await page.getByText('無法複製這筆拼單', { exact: true }).waitFor()
    console.log('exploration ordering and history, copy cancellation flow, reset deadline and participation, management privacy')

    await page.reload()
    await go('group-buy/gb002?product=pvc-set')
    await button('加入拼單').click()
    await page.getByRole('link', { name: '立即註冊' }).click()
    for (const [field, value] of [['電子郵件', 'kabo-prototype-check@example.com'], ['密碼', 'Demo1234'], ['確認密碼', 'Demo1234']]) {
      await label(field).click()
      await label(field).fill(value)
      assert.equal(await label(field).inputValue(), value, field)
    }
    await page.getByRole('checkbox').check()
    await button('繼續').click()
    await page.waitForURL(/#\/otp/).catch(async (error) => {
      console.error('Registration errors:', await page.getByRole('alert').allTextContents())
      throw error
    })
    for (let index = 1; index <= 6; index++) await label('驗證碼第 ' + index + ' 位').fill(String(index))
    await button('驗證').click()
    await label('顯示名稱').fill('測試會員')
    await button('完成註冊').click()
    await dialog().getByRole('heading', { name: '綁定手機號碼' }).waitFor()
    await page.keyboard.press('Escape')
    await button('加入拼單').click()
    await dialog().getByRole('heading', { name: '綁定手機號碼' }).waitFor()
    await label('手機號碼').fill('0912345678')
    await button('送出驗證碼').click()
    await page.getByRole('alert').filter({ hasText: /已被其他帳號綁定/ }).waitFor()
    await label('手機號碼').fill('0912340000')
    await button('送出驗證碼').click()
    for (let index = 1; index <= 6; index++) await label('驗證碼第 ' + index + ' 位').fill(String(index))
    await button('驗證').click()
    assert.equal(await qty.inputValue(), '1')
    await dialog().getByRole('heading', { name: '確認參與拼單' }).waitFor()
    await page.keyboard.press('Escape')
    assert.equal(await page.getByRole('heading', { name: '我的選購紀錄' }).count(), 0)
    console.log('signup, Email OTP, phone collision, phone OTP and join intent')

    const cdp = await context.newCDPSession(page)
    const { nodes } = await cdp.send('Accessibility.getFullAXTree')
    const roles = new Set(['button', 'checkbox', 'link', 'spinbutton', 'textbox'])
    const unnamed = nodes.filter((node) => !node.ignored && roles.has(node.role?.value) && !node.name?.value)
    assert.deepEqual(unnamed.map((node) => node.role.value), [])
    await cdp.detach()
    console.log('Chrome AX tree: detail controls have accessible names')

    await page.setViewportSize({ width: 320, height: 844 })
    await page.evaluate(() => {
      const elements = [...document.querySelectorAll('main *')].filter((element) => element instanceof HTMLElement)
      const fontSizes = elements.map((element) => parseFloat(getComputedStyle(element).fontSize))
      elements.forEach((element, index) => element.style.setProperty('font-size', fontSizes[index] * 2 + 'px', 'important'))
    })
    assert.equal(await page.locator('main').evaluate((element) => element.scrollWidth <= element.clientWidth), true)
    await page.reload()
    console.log('Detail page reflows in a 320px viewport with 200% text-size override')

    const stateChecks = await page.evaluate(async () => {
      const { useGroupBuyStore } = await import('/kabo-prototype/src/core/store/groupBuyStore.ts')
      const { useGlobalStore } = await import('/kabo-prototype/src/core/store/globalStore.ts')
      const { useNotificationStore } = await import('/kabo-prototype/src/core/store/notificationStore.ts')
      const { useChatStore, getReadOnlyReason } = await import('/kabo-prototype/src/core/store/chatStore.ts')
      const store = useGroupBuyStore.getState()
      const setRole = useGlobalStore.getState().setRole
      useGlobalStore.getState().setRole('seller')
      const expiredDraft = {
        title: '過期發布測試', description: '', products: [{ id: 'p1', name: '測試', originalPrice: 100 }],
        category: ['官方周邊'], goal: '無', gift: '', discountType: 'amount', discountValue: 10,
        threshold: 100, deadline: new Date(Date.now() - 60_000),
      }
      const expiredPublicationRejected = !store.createGroupBuy(expiredDraft, 'u001', '王小明')
      const { id, name } = store.groupBuys[0].products[0]
      const buyer = {
        userId: 'u003', name: '測試買家', items: [{ productId: id, name, qty: 1, originalPrice: 85 }],
        confirmedAmount: 85, joinedAt: new Date(),
      }
      const future = new Date(Date.now() + 3600_000)
      const makeGroup = (id, overrides = {}) => ({
        ...store.groupBuys[0], id, sellerId: 'u001', status: '進行中', buyers: [], exitedUserIds: [], buyerCount: 0,
        discountType: 'percentage', discountValue: 7, currentAmount: 0, threshold: 100,
        deadline: future, products: [{ id: buyer.items[0].productId, name, originalPrice: 85 }], ...overrides,
      })
      useGroupBuyStore.setState({ groupBuys: [
        ...Array.from({ length: 5 }, (_, index) => makeGroup('quota' + index, {
          buyers: [buyer], buyerCount: 1, currentAmount: 85, status: index % 2 ? '進行中' : '已截止',
        })),
        makeGroup('join'),
        makeGroup('cancel'),
        makeGroup('expired', { deadline: new Date(Date.now() - 1000) }),
        makeGroup('stress', {
          products: [{ id: 'long', name: '驗收超長商品名'.repeat(6), originalPrice: 1234567890123.45 }],
        }),
      ] })
      const qty = (qty) => [{ productId: id, qty }]
      const events = (id, type) => useNotificationStore.getState().notifications.filter((item) =>
        item.linkTo === '/group-buy/' + id && item.type === type)
      const recipients = (id, type) => events(id, type).map(({ targetUserId }) => targetUserId).sort().join(',')
      const reason = (roomId) => getReadOnlyReason(useChatStore.getState().rooms.find((room) => room.id === roomId))
      const group = (id) => useGroupBuyStore.getState().groupBuys.find((entry) => entry.id === id)
      const run = { expiredPublicationRejected }
      setRole('buyer-unjoined')
      run.quotaFull = !store.joinGroupBuy('join', 'u003', buyer.name, qty(2))
      run.expired = !store.joinGroupBuy('expired', 'u003', buyer.name, qty(1))
      setRole('seller')
      run.orderedRelease = store.updateStatus('quota0', '已下單') &&
        !store.updateStatus('quota0', '已下單') && recipients('quota0', 'group_ordered') === 'u003'
      setRole('buyer-unjoined')
      run.joinOnce = store.joinGroupBuy('join', 'u003', buyer.name, qty(2)) &&
        !store.joinGroupBuy('join', 'u003', buyer.name, qty(2)) &&
        events('join', 'buyer_joined').length === 1 && group('join').currentAmount === 170 &&
        recipients('join', 'group_reached') === 'u001,u003'
      setRole('buyer-joined')
      run.reached = !store.joinGroupBuy('join', 'u002', '測試對象', qty(1))
      setRole('buyer-unjoined')
      run.canEditWhenFull = store.updateBuyerItems('join', 'u003', qty(1)) &&
        store.updateBuyerItems('join', 'u003', qty(1)) &&
        events('join', 'buyer_items_updated').length === 1 && group('join').currentAmount === 85 &&
        recipients('join', 'group_below_threshold') === 'u001,u003'
      setRole('buyer-joined')
      run.unlock = store.joinGroupBuy('join', 'u002', '測試對象', qty(1)) &&
        recipients('join', 'group_reached') === 'u001,u001,u002,u003,u003'
      run.canLeaveWhenFull = store.leaveGroupBuy('join', 'u002') &&
        !store.leaveGroupBuy('join', 'u002') &&
        !store.joinGroupBuy('join', 'u002', '測試對象', qty(1)) &&
        events('join', 'buyer_left').length === 1 && reason('join__u002').includes('已退出') &&
        recipients('join', 'group_below_threshold') === 'u001,u001,u003,u003'
      run.canJoinCancellationFixture = store.joinGroupBuy('cancel', 'u002', '測試對象', qty(1))
      setRole('seller')
      run.selfPurchase = store.joinGroupBuy('stress', 'u001', '測試發起人', [{ productId: 'long', qty: 1 }]) &&
        events('stress', 'buyer_joined').length === 0 &&
        !useChatStore.getState().rooms.some((room) => room.id === 'stress__u001') &&
        recipients('stress', 'group_reached') === 'u001'
      store.closeExpired()
      run.autoClose = group('expired').status === '已截止' &&
        events('expired', 'group_closed').some((item) => item.targetUserId === 'u001')
      run.complete = store.updateStatus('join', '已截止') && recipients('join', 'group_closed') === 'u001,u003' &&
        store.updateStatus('join', '已下單') &&
        !store.removeBuyer('join', 'u003') && !store.updateStatus('join', '進行中', { deadline: future }) &&
        store.updateStatus('join', '已完成') && !store.updateStatus('join', '已取消') &&
        events('join', 'group_completed').map((item) => item.targetUserId).join(',') === 'u003' &&
        reason('join__u003').includes('已完成')
      run.cancel = store.updateStatus('cancel', '已取消', { cancelReason: '測試取消原因' }) &&
        !store.updateStatus('cancel', '進行中', { deadline: future }) &&
        group('cancel').cancelReason === '測試取消原因' &&
        events('cancel', 'group_cancelled').map((item) => item.targetUserId).join(',') === 'u002' &&
        reason('cancel__u002').includes('已取消')
      return run
    })
    assert.deepEqual(Object.entries(stateChecks).filter(([, passed]) => !passed), [])
    console.log('Demo store: quotas, expiry, duplicate actions, full-group edit/exit, threshold crossings and final states')
    await go('search?q=' + encodeURIComponent('驗收超長商品名'))
    const stressCard = page.locator('.product-search-card').filter({ hasText: '驗收超長商品名' })
    await stressCard.getByText('NT$1,234,567,890,123.45', { exact: true }).waitFor()
    assert.equal(await page.locator('main').evaluate((element) => element.scrollWidth <= element.clientWidth), true)

    assert.deepEqual(errors, [])
    console.log('share, favorites, and 404')
  } finally {
    await browser.close()
  }
}

main().catch((error) => { console.error(error); process.exitCode = 1 }).finally(() => server.kill())
