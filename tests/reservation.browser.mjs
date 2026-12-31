import assert from 'node:assert/strict'

// Use only on disposable Mock data. Start on the authenticated checkout screen.
// The fixture expires the quote or races GOLD usage immediately before the first response.
export async function verifyReservationRecovery(
  page,
  { expectedCode, action, race },
) {
  const calls = []
  const observe = request => {
    if (
      request.method() === 'POST' &&
      /\/api\/orders(?:\/[^/]+\/(?:checkout|cancel-reservation))?$/.test(
        new URL(request.url()).pathname,
      )
    ) {
      calls.push(request)
    }
  }
  page.on('request', observe)
  try {
    const initial = page.waitForResponse(
      r => r.url().endsWith('/api/orders') && r.request().method() === 'POST',
    )
    await page.getByRole('button', { name: 'Підтвердити замовлення' }).click()
    await race?.()
    const response = await initial
    assert.equal(response.status(), 409)
    const { code, quote } = await response.json()
    assert.equal(code, expectedCode)
    const { orderId } = quote
    assert.ok(orderId && quote.quoteId)
    const confirm = page.getByRole('button', { name: 'Підтвердити оплату' })
    await confirm.waitFor()
    await page
      .getByText('До сплати ' + quote.finalAmountToPay + ' ' + quote.currency)
      .waitFor()
    assert.equal(calls.length, 1)
    if (expectedCode === 'Order.GoldUpgradeFailed')
      await page.getByText(/GOLD недоступний/).waitFor()

    let confirmed = quote
    if (action !== 'confirm') {
      await page.getByText('Перейти до кабінету').click()
      const card = page.locator('[data-order-id="' + orderId + '"]')
      await card.waitFor()
      await page.reload()
      if (action === 'cancel') {
        const cancelled = page.waitForResponse(r =>
          r.url().endsWith('/orders/' + orderId + '/cancel-reservation'),
        )
        await card.getByText('Скасувати бронювання').click()
        assert.ok((await cancelled).ok())
        assert.equal(calls.length, 2)
        await card.waitFor({ state: 'detached' })
        return orderId
      }
      const preview = page.waitForResponse(r =>
        r.url().endsWith('/orders/checkout-preview'),
      )
      await card.getByText('Продовжити оплату').click()
      confirmed = await (await preview).json()
      assert.equal(confirmed.orderId, orderId)
      await confirm.waitFor()
      assert.equal(calls.length, 1)
    }
    const paid = page.waitForResponse(r =>
      r.url().endsWith('/orders/' + orderId + '/checkout'),
    )
    const status = page.waitForResponse(
      r =>
        r.url().endsWith('/orders/' + orderId + '/status') &&
        r.request().method() === 'GET',
    )
    await confirm.click()
    const result = await paid
    assert.equal(result.status(), 200)
    assert.equal(await result.json(), orderId)
    assert.equal(calls.length, 2)
    assert.equal(calls[1].postDataJSON().quoteId, confirmed.quoteId)
    assert.equal(calls[1].postDataJSON().applyGoldUpgrade, false)
    assert.notEqual(
      calls[0].headers()['idempotency-key'],
      calls[1].headers()['idempotency-key'],
    )
    assert.ok(calls[1].headers()['idempotency-key'])
    const verified = await (await status).json()
    assert.equal(verified.id, orderId)
    assert.equal(verified.status, 'Paid')
    const orders = page.waitForResponse(
      r => r.url().endsWith('/api/orders') && r.request().method() === 'GET',
    )
    await page.goto(new URL('/profile', page.url()).href)
    const matches = (await (await orders).json()).activeOrders.filter(
      o => o.id === orderId,
    )
    assert.equal(matches.length, 1)
    assert.equal(matches[0].status, 'Paid')
    assert.equal(matches[0].amountPaid, confirmed.finalAmountToPay)
    assert.ok(
      matches[0].tickets.length > 0 &&
        matches[0].tickets.every(t => t.status === 'Valid'),
    )
    const card = page.locator('[data-order-id="' + orderId + '"]')
    await card.locator('summary').click()
    await card.locator('details svg:has(title)').first().waitFor()
    return orderId
  } finally {
    page.off('request', observe)
  }
}
