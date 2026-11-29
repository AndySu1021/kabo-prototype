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
      const joinButton = summary.getByRole('button', { name: '加入拼單', exact: true })
      const products = page.getByRole('region', { name: '可購買商品' })
      const guidance = summary.getByText('挑一件你想買的商品，一起湊到滿額門檻。', { exact: true })
      const progress = summary.getByRole('progressbar', { name: '拼單進度' })
      const record = page.getByRole('heading', { name: '我的選購紀錄' })
      const reviewButton = button('檢視參與明細')
      const expectFocused = async (locator) => assert.equal(
        await locator.evaluate(node => node === document.activeElement && node.matches(':focus-visible')), true,
      )
      const checkUnavailable = async (route, reason) => {
        await go(route)
        await summary.getByText(reason, { exact: true }).waitFor()
        assert.equal(await joinButton.count(), 0)
        assert.equal(await guidance.count(), 0)
        assert.equal(await reviewButton.count(), 0)
      }
      const full = '此拼單已滿額，暫停接受新買家。'
      const closed = '目前未開放加入拼單。'
      await checkUnavailable('group-buy/gb003', full)
      await checkUnavailable('group-buy/gb004', closed)
      await go('')
      const trial = page.getByRole('article').filter({ hasText: '2aN × H2H 小卡拼單（試用）' })
      await trial.getByText('滿額禮 · H2H 聯名小卡包（1 包）', { exact: true }).waitFor()
      assert.match(await trial.innerText(), /還差 NT\$559[\s\S]*NT\$740 \/ NT\$1,299[\s\S]*2 人參與/)
      await trial.getByRole('link', { name: '2aN × H2H 小卡拼單（試用）' }).click()
      await summary.getByText('活動滿額禮歸發起人', { exact: true }).waitFor()
      await page.waitForFunction(() => [...document.images].some((image) =>
        image.src.includes('photocard-pack') && image.naturalWidth > 0))
      await capture('trial-guest')
      await go('group-buy/gb002')
      await guidance.waitFor()
      await joinButton.click()
      await page.getByLabel('電子郵件', { exact: true }).fill('buyer@example.com')
      await page.getByLabel('密碼', { exact: true }).fill('Demo1234')
      await button('登入').click()
      await page.waitForURL(/gb002\?join=1$/)
      await page.waitForFunction(() => document.activeElement.matches('.detail-catalog'))
      assert.equal(await products.getByRole('checkbox', { checked: true }).count(), 0)

      await go('group-buy/gb001')
      await joinButton.click()
      await products.getByRole('checkbox', { name: '四色眼影盤｜冷粉棕', exact: true }).check()
      await products.getByText('加上你的品項，預計達標', { exact: true }).waitFor()
      await reviewButton.click()
      const trialReview = page.getByRole('dialog')
      assert.match(await trialReview.innerText(), /NT\$580[\s\S]*NT\$590[\s\S]*NT\$1,330/)
      await capture('trial-review')
      await trialReview.getByRole('button', { name: '確認加入', exact: true }).click()
      await record.waitFor()
      assert.match(await progress.getAttribute('aria-valuetext'), /100%，已達標/)

      await checkUnavailable('group-buy/gb003', full)
      await capture('full')
      await checkUnavailable('group-buy/gb004', closed)
      await capture('closed')
      await go('group-buy/gb002')
      await guidance.waitFor()
      await progress.waitFor()
      await capture('entry')
      for (let tab = 0; tab < 8 && !await joinButton.evaluate(node => node === document.activeElement); tab++) {
        await page.keyboard.press('Tab')
      }
      await expectFocused(joinButton)
      await page.keyboard.press('Enter')
      await expectFocused(products)
      const [top, headerBottom, mainBottom] = await products.evaluate(node => [
        node.getBoundingClientRect().top, document.querySelector('.app-header').getBoundingClientRect().bottom,
        node.closest('main').getBoundingClientRect().bottom,
      ])
      assert.ok(top >= headerBottom && top < mainBottom, String([top, headerBottom, mainBottom]))
      await capture('focus')
      await page.keyboard.press('Tab')
      const first = products.getByRole('checkbox', { name: 'FESTA 寫真冊', exact: true })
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
      await capture('target')
      await reviewButton.focus()
      await page.keyboard.press('Enter')
      const dialog = page.getByRole('dialog')
      await dialog.getByText('NT$9,600', { exact: true }).first().waitFor()
      assert.equal(await record.count(), 0)
      await capture('review')
      await page.keyboard.press('Escape')
      await expectFocused(reviewButton)
      assert.equal(await quantity.inputValue(), '8')
      await page.keyboard.press('Enter')
      const confirm = dialog.getByRole('button', { name: '確認加入', exact: true })
      await page.keyboard.press('Tab')
      await expectFocused(confirm)
      await page.keyboard.press('Enter')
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
      assert.deepEqual(errors, [])
      console.log('Production preview: /kabo-prototype/, hash deep link, CSS, icon and images')
      await checkGroupBuyCreation(browser, base, { preview })
      return
    }

    await checkGroupBuyCreation(browser, base, { preview })
    await checkJoinGuidance(browser, screenshots)
    for (const width of [320, 360, 375, 390, 430, 640, 768, 1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: 844 })
      for (const path of ['', 'search?q=PVC', 'group-buy/gb001', 'favorites', 'login']) {
        await go(path)
        const viewport = await page.evaluate(() => ({
          root: document.documentElement.scrollWidth,
          main: document.querySelector('main').scrollWidth,
          width: window.innerWidth,
        }))
        assert.ok(viewport.root <= width && viewport.main <= width, JSON.stringify({ path, width, viewport }))
      }
    }
    console.log('10 viewports × 5 routes: no horizontal page overflow')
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
    await go('search?q=PVC')
    await page.getByText('開放加入', { exact: true }).waitFor()
    await page.locator('.product-search-card a').first().click()
    await button('加入拼單').click()
    await label('電子郵件').fill('buyer@example.com')
    await label('密碼').fill('Demo1234')
    await button('登入').click()
    await page.waitForURL(/gb002\?product=pvc-set&join=1$/)
    const qty = page.getByRole('spinbutton', { name: /PVC/ })
    assert.equal(await qty.inputValue(), '1')
    assert.equal(await page.getByRole('checkbox', { name: /PVC/ }).evaluate((node) => node === document.activeElement), true)
    await qty.fill('2')
    await button('檢視參與明細').focus()
    await page.keyboard.press('Enter')
    await dialog().waitFor()
    await capture('mobile-participation')
    assert.match(await dialog().innerText(), /NT\$1,530/)
    assert.match(await dialog().innerText(), /NT\$1,700/)
    assert.equal(await page.evaluate(() => document.activeElement.textContent), '返回修改')
    await page.keyboard.press('Shift+Tab')
    assert.equal(await page.evaluate(() => document.activeElement.textContent), '確認加入')
    await page.keyboard.press('Escape')
    assert.equal(await page.evaluate(() => document.activeElement.textContent), '檢視參與明細')
    assert.equal(await qty.inputValue(), '2')
    await button('檢視參與明細').click()
    await context.setOffline(true)
    await dialog().getByText('連線恢復後即可確認，已保留你的選購內容。').waitFor()
    assert.equal(await button('確認加入').isEnabled(), false)
    await context.setOffline(false)
    await button('確認加入').click()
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
    await page.getByText('每件折抵金額須低於所有商品的原價。').waitFor()
    await label('折抵金額（NT$）').fill('5.025')
    await button('下一步').click()
    await button('發布拼單').dblclick()
    await page.getByRole('heading', { name: 'KABO 驗收拼單' }).waitFor()
    const created = page.url()
    await page.getByRole('link', { name: '編輯拼單' }).click()
    await page.locator('#group-title').fill('應捨棄的名稱')
    await page.evaluate(() => window.history.back())
    await dialog().getByRole('heading', { name: '尚未儲存變更' }).waitFor()
    await button('離開且不儲存').click()
    await page.waitForURL(created)
    await page.getByRole('heading', { name: 'KABO 驗收拼單' }).waitFor()
    await page.getByRole('checkbox', { name: /測試超長商品/ }).check()
    await button('檢視參與明細').click()
    assert.match(await dialog().innerText(), /NT\$5\.03/)
    await button('確認加入').click()
    await page.getByRole('heading', { name: '我的選購紀錄' }).waitFor()
    assert.equal(await page.getByRole('link', { name: '開啟聊天室' }).count(), 0)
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
    const lockedProduct = page.getByRole('group', { name: '商品 1', exact: true })
    assert.equal(await lockedProduct.getByLabel('商品名稱').isEditable(), false)
    assert.equal(await lockedProduct.getByLabel('原價（NT$）').isEditable(), false)
    assert.equal(await lockedProduct.getByRole('button', { name: /移除商品/ }).count(), 0)
    await lockedProduct.getByLabel('商品網址', { exact: true }).fill('https://')
    await button('儲存拼單').click()
    await lockedProduct.getByText(/請輸入有效的 HTTP 或 HTTPS 商品網址/).waitFor()
    await page.waitForFunction(() => document.activeElement.id.endsWith('sourceUrl'))
    await lockedProduct.getByLabel('商品網址', { exact: true }).fill('https://example.com/item')
    await button('說明與贈品').click()
    await page.getByText('補充說明（選填）').click()
    await page.locator('#group-note').fill('更新活動備註')
    await button('儲存拼單').click()
    await button('確定修改').click()
    await page.getByText('更新活動備註', { exact: true }).waitFor()
    await button('截止拼單').click()
    await button('返回').last().click()
    await button('截止拼單').click()
    await button('確定截止').click()
    await button('移除 陳小花').click()
    await button('確定移除').click()
    await button('重新開啟').click()
    await label('新截止時間').fill('2099-01-01T12:00')
    await button('確定開啟').click()
    await page.getByRole('link', { name: '編輯拼單' }).waitFor()
    await login('test')
    await go('notifications')
    await page.getByText('你被移出拼單', { exact: true }).click()
    await page.getByRole('link', { name: '查看聊天紀錄' }).click()
    await page.getByText('買家已被移出拼單，聊天室僅供閱覽。').waitFor()
    assert.equal(await composer.count(), 0)
    await go('notifications')
    await button('全部標為已讀').click()
    assert.equal(await page.getByText('未讀', { exact: true }).count(), 0)
    console.log('locked products, source field error, edit, close, remove, reopen and notifications')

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
    assert.equal(await page.getByRole('checkbox', { name: /PVC/ }).evaluate((node) => node === document.activeElement), true)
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
      const reason = (roomId) => getReadOnlyReason(useChatStore.getState().rooms.find((room) => room.id === roomId))
      const group = (id) => useGroupBuyStore.getState().groupBuys.find((entry) => entry.id === id)
      const run = {}
      setRole('buyer-unjoined')
      run.quotaFull = !store.joinGroupBuy('join', 'u003', buyer.name, qty(2))
      run.expired = !store.joinGroupBuy('expired', 'u003', buyer.name, qty(1))
      setRole('seller')
      run.orderedRelease = store.updateStatus('quota0', '已下單') && !events('quota0', 'group_ordered').length
      setRole('buyer-unjoined')
      run.joinOnce = store.joinGroupBuy('join', 'u003', buyer.name, qty(2)) &&
        !store.joinGroupBuy('join', 'u003', buyer.name, qty(2)) &&
        events('join', 'buyer_joined').length === 1 && group('join').currentAmount === 170
      setRole('buyer-joined')
      run.reached = !store.joinGroupBuy('join', 'u002', '測試對象', qty(1))
      setRole('buyer-unjoined')
      run.canEditWhenFull = store.updateBuyerItems('join', 'u003', qty(1)) &&
        store.updateBuyerItems('join', 'u003', qty(1)) &&
        events('join', 'buyer_items_updated').length === 1 && group('join').currentAmount === 85
      setRole('buyer-joined')
      run.unlock = store.joinGroupBuy('join', 'u002', '測試對象', qty(1)) &&
        events('join', 'group_reached').length === 2
      run.canLeaveWhenFull = store.leaveGroupBuy('join', 'u002') &&
        !store.leaveGroupBuy('join', 'u002') &&
        !store.joinGroupBuy('join', 'u002', '測試對象', qty(1)) &&
        events('join', 'buyer_left').length === 1 && reason('join__u002').includes('已退出')
      run.canJoinCancellationFixture = store.joinGroupBuy('cancel', 'u002', '測試對象', qty(1))
      setRole('seller')
      run.selfPurchase = store.joinGroupBuy('stress', 'u001', '測試發起人', [{ productId: 'long', qty: 1 }]) &&
        events('stress', 'buyer_joined').length === 0 &&
        !useChatStore.getState().rooms.some((room) => room.id === 'stress__u001')
      store.closeExpired()
      run.autoClose = group('expired').status === '已截止' &&
        events('expired', 'group_closed').some((item) => item.targetUserId === 'u001')
      run.complete = store.updateStatus('join', '已截止') && store.updateStatus('join', '已下單') &&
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
