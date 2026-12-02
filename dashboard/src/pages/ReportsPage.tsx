import React, { useMemo, useState } from 'react'
import { Download, TrendingUp, ShoppingBag, Wallet, Receipt, BarChart3 } from 'lucide-react'
import { useAdmin } from '../context/AdminContext'
import { formatBDT } from '../utils/format'
import type { Order } from '../types/admin'

type RangePreset = '7' | '30' | '90' | '365' | 'all' | 'custom'

const toInputDate = (d: Date) => d.toISOString().slice(0, 10)

const csvEscape = (value: unknown) => {
  const str = String(value ?? '')
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str
}

const downloadCsv = (filename: string, rows: unknown[][]) => {
  const blob = new Blob([rows.map((r) => r.map(csvEscape).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export const ReportsPage: React.FC = () => {
  const { orders, products, categories } = useAdmin()
  const [preset, setPreset] = useState<RangePreset>('30')
  const [from, setFrom] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 29)
    return toInputDate(d)
  })
  const [to, setTo] = useState(() => toInputDate(new Date()))

  const applyPreset = (next: RangePreset) => {
    setPreset(next)
    if (next === 'custom') return
    const end = new Date()
    setTo(toInputDate(end))
    if (next === 'all') {
      const earliest = orders.reduce((min, o) => (o.createdAt && o.createdAt < min ? o.createdAt : min), toInputDate(end))
      setFrom(earliest.slice(0, 10))
      return
    }
    const start = new Date()
    start.setDate(start.getDate() - (Number(next) - 1))
    setFrom(toInputDate(start))
  }

  const rangeOrders = useMemo(
    () =>
      orders.filter((o) => {
        const day = (o.createdAt || '').slice(0, 10)
        return day >= from && day <= to
      }),
    [orders, from, to]
  )

  const report = useMemo(() => {
    const valid = rangeOrders.filter((o) => o.status !== 'Cancelled')
    const gross = valid.reduce((s, o) => s + Number(o.total || 0), 0)
    const paid = valid.filter((o) => o.paymentStatus === 'Paid').reduce((s, o) => s + Number(o.total || 0), 0)
    const discounts = valid.reduce((s, o) => s + Number(o.discount || 0), 0)
    const shipping = valid.reduce((s, o) => s + Number(o.shippingFee || 0), 0)
    const unitsSold = valid.reduce((s, o) => s + o.items.reduce((n, i) => n + Number(i.qty || 0), 0), 0)
    const refunded = rangeOrders.filter((o) => o.paymentStatus === 'Refunded').reduce((s, o) => s + Number(o.total || 0), 0)

    const byDay = new Map<string, { orders: number; revenue: number }>()
    const start = new Date(`${from}T00:00:00`)
    const end = new Date(`${to}T00:00:00`)
    for (let d = new Date(start); d <= end && byDay.size < 400; d.setDate(d.getDate() + 1)) {
      byDay.set(toInputDate(d), { orders: 0, revenue: 0 })
    }
    valid.forEach((o) => {
      const key = (o.createdAt || '').slice(0, 10)
      const slot = byDay.get(key) || { orders: 0, revenue: 0 }
      slot.orders += 1
      slot.revenue += Number(o.total || 0)
      byDay.set(key, slot)
    })

    const productMap = new Map<string, { name: string; qty: number; revenue: number; category: string }>()
    const categoryMap = new Map<string, { qty: number; revenue: number }>()
    const paymentMap = new Map<string, { orders: number; revenue: number }>()
    valid.forEach((o: Order) => {
      const pm = String(o.payment || 'cod').toUpperCase()
      const pSlot = paymentMap.get(pm) || { orders: 0, revenue: 0 }
      pSlot.orders += 1
      pSlot.revenue += Number(o.total || 0)
      paymentMap.set(pm, pSlot)
      o.items.forEach((item) => {
        const product = products.find((p) => String(p.id) === String(item.id))
        const category = product?.category || 'uncategorised'
        const line = Number(item.price || 0) * Number(item.qty || 0)
        const prod = productMap.get(String(item.id)) || { name: item.name, qty: 0, revenue: 0, category }
        prod.qty += Number(item.qty || 0)
        prod.revenue += line
        productMap.set(String(item.id), prod)
        const cat = categoryMap.get(category) || { qty: 0, revenue: 0 }
        cat.qty += Number(item.qty || 0)
        cat.revenue += line
        categoryMap.set(category, cat)
      })
    })

    return {
      totalOrders: rangeOrders.length,
      validOrders: valid.length,
      cancelled: rangeOrders.length - valid.length,
      gross,
      paid,
      outstanding: gross - paid,
      discounts,
      shipping,
      refunded,
      unitsSold,
      aov: valid.length ? Math.round(gross / valid.length) : 0,
      daily: Array.from(byDay.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([day, v]) => ({ day, ...v })),
      topProducts: Array.from(productMap.entries())
        .map(([id, v]) => ({ id, ...v }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 10),
      categories: Array.from(categoryMap.entries())
        .map(([slug, v]) => ({ slug, name: categories.find((c) => c.slug === slug)?.name || slug, ...v }))
        .sort((a, b) => b.revenue - a.revenue),
      payments: Array.from(paymentMap.entries()).map(([method, v]) => ({ method, ...v })).sort((a, b) => b.revenue - a.revenue),
    }
  }, [rangeOrders, from, to, products, categories])

  const maxDaily = Math.max(1, ...report.daily.map((d) => d.revenue))
  const maxCategory = Math.max(1, ...report.categories.map((c) => c.revenue))

  const exportOrders = () =>
    downloadCsv(`fungearbd-orders-${from}-to-${to}.csv`, [
      ['Order ID', 'Date', 'Customer', 'Email', 'Status', 'Payment', 'Payment Status', 'Items', 'Subtotal', 'Discount', 'Shipping', 'Total'],
      ...rangeOrders.map((o) => [
        o.id,
        (o.createdAt || '').slice(0, 10),
        o.customerName,
        o.customerEmail,
        o.status,
        o.payment,
        o.paymentStatus,
        o.items.reduce((n, i) => n + Number(i.qty || 0), 0),
        o.subtotal,
        o.discount,
        o.shippingFee,
        o.total,
      ]),
    ])

  const exportSummary = () =>
    downloadCsv(`fungearbd-sales-summary-${from}-to-${to}.csv`, [
      ['Metric', 'Value'],
      ['Period', `${from} to ${to}`],
      ['Orders (all)', report.totalOrders],
      ['Orders (excluding cancelled)', report.validOrders],
      ['Cancelled orders', report.cancelled],
      ['Gross revenue (BDT)', report.gross],
      ['Collected revenue (BDT)', report.paid],
      ['Outstanding collection (BDT)', report.outstanding],
      ['Refunded (BDT)', report.refunded],
      ['Discounts given (BDT)', report.discounts],
      ['Shipping charged (BDT)', report.shipping],
      ['Units sold', report.unitsSold],
      ['Average order value (BDT)', report.aov],
      [],
      ['Date', 'Orders', 'Revenue (BDT)'],
      ...report.daily.map((d) => [d.day, d.orders, d.revenue]),
      [],
      ['Top product', 'Units', 'Revenue (BDT)'],
      ...report.topProducts.map((p) => [p.name, p.qty, p.revenue]),
      [],
      ['Category', 'Units', 'Revenue (BDT)'],
      ...report.categories.map((c) => [c.name, c.qty, c.revenue]),
    ])

  const cards = [
    { label: 'Gross Revenue', value: formatBDT(report.gross), sub: `${report.validOrders} orders`, icon: TrendingUp },
    { label: 'Collected', value: formatBDT(report.paid), sub: `${formatBDT(report.outstanding)} outstanding`, icon: Wallet },
    { label: 'Avg Order Value', value: formatBDT(report.aov), sub: `${report.unitsSold} units sold`, icon: ShoppingBag },
    { label: 'Discounts & Refunds', value: formatBDT(report.discounts), sub: `${formatBDT(report.refunded)} refunded`, icon: Receipt },
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Sales & Revenue Reports</h2>
          <p className="text-xs text-slate-500">Revenue, top products, category and payment breakdowns for any date range.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={exportSummary} className="btn-secondary text-xs px-3 py-2">
            <Download className="w-3.5 h-3.5" /> Summary CSV
          </button>
          <button type="button" onClick={exportOrders} className="btn-primary text-xs px-3 py-2">
            <Download className="w-3.5 h-3.5" /> Orders CSV
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          {([
            ['7', 'Last 7 days'],
            ['30', 'Last 30 days'],
            ['90', 'Last 90 days'],
            ['365', 'Last 12 months'],
            ['all', 'All time'],
            ['custom', 'Custom'],
          ] as Array<[RangePreset, string]>).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => applyPreset(id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                preset === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-end gap-2">
          <div>
            <label className="label-field" htmlFor="report-from">From</label>
            <input
              id="report-from"
              type="date"
              value={from}
              max={to}
              onChange={(e) => {
                setPreset('custom')
                setFrom(e.target.value)
              }}
              className="input-field text-xs"
            />
          </div>
          <div>
            <label className="label-field" htmlFor="report-to">To</label>
            <input
              id="report-to"
              type="date"
              value={to}
              min={from}
              onChange={(e) => {
                setPreset('custom')
                setTo(e.target.value)
              }}
              className="input-field text-xs"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        {cards.map(({ label, value, sub, icon: Icon }) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium">{label}</span>
              <Icon className="w-4 h-4 text-brand" />
            </div>
            <p className="text-2xl font-bold text-slate-900 mt-2 font-mono tabular-nums">{value}</p>
            <p className="text-[11px] text-slate-500 mt-1 tabular-nums">{sub}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="text-sm font-bold text-slate-900 mb-4">Daily Revenue</h3>
        {report.daily.length === 0 ? (
          <p className="text-xs text-slate-500">No days in range.</p>
        ) : (
          <div className="flex items-end gap-[2px] h-44 overflow-x-auto">
            {report.daily.map((d) => (
              <div
                key={d.day}
                className="flex-1 min-w-[6px] bg-brand/80 hover:bg-accent rounded-t"
                style={{ height: `${Math.max(2, (d.revenue / maxDaily) * 100)}%` }}
                title={`${d.day}: ${d.orders} orders · ${formatBDT(d.revenue)}`}
              />
            ))}
          </div>
        )}
        <div className="flex justify-between text-[11px] text-slate-400 mt-2 font-mono">
          <span>{from}</span>
          <span>{to}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <h3 className="text-sm font-bold text-slate-900 p-4 border-b border-slate-100">Top Selling Products</h3>
          {report.topProducts.length === 0 ? (
            <div className="p-10 text-center">
              <BarChart3 className="w-7 h-7 text-slate-300 mx-auto mb-2" />
              <p className="text-xs text-slate-500">No sales in this period.</p>
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Product</th>
                  <th className="py-2.5 px-4 text-right">Units</th>
                  <th className="py-2.5 px-4 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.topProducts.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 px-4 text-slate-800 truncate max-w-[260px]">{p.name}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{p.qty}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums">{formatBDT(p.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="text-sm font-bold text-slate-900 mb-3">Sales by Category</h3>
            {report.categories.length === 0 ? (
              <p className="text-xs text-slate-500">No sales in this period.</p>
            ) : (
              <ul className="space-y-2.5">
                {report.categories.map((c) => (
                  <li key={c.slug}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium text-slate-700">{c.name}</span>
                      <span className="font-mono tabular-nums text-slate-900">{formatBDT(c.revenue)} · {c.qty} units</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-brand rounded-full" style={{ width: `${(c.revenue / maxCategory) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="text-sm font-bold text-slate-900 mb-3">Payment Methods</h3>
            {report.payments.length === 0 ? (
              <p className="text-xs text-slate-500">No payments in this period.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {report.payments.map((p) => (
                  <li key={p.method} className="flex justify-between py-2 text-xs">
                    <span className="font-semibold text-slate-700">{p.method}</span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {p.orders} orders · {formatBDT(p.revenue)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
