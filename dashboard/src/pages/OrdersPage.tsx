import React, { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import {
  Search,
  ShoppingBag,
  Clock,
  PackageCheck,
  Truck,
  CheckCircle2,
  XCircle,
  X,
  Eye,
  Printer,
} from 'lucide-react'
import { useAdmin } from '../context/AdminContext'
import { formatBDT } from '../utils/format'
import { OrderStatusBadge, PaymentStatusBadge } from '../components/common/StatusBadge'
import { ImageWithFallback } from '../components/common/ImageWithFallback'
import type { Order, OrderStatus, PaymentStatus } from '../types/admin'

const ORDER_STATUSES: OrderStatus[] = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled']
const PAYMENT_STATUSES: PaymentStatus[] = ['Pending', 'Paid', 'Refunded']

export const OrdersPage: React.FC = () => {
  const { orders, orderStats, updateOrder, notify } = useAdmin()
  const [searchParams, setSearchParams] = useSearchParams()

  const initialStatus = searchParams.get('status') || 'All'
  const initialOrderId = searchParams.get('orderId') || ''

  const [statusFilter, setStatusFilter] = useState<string>(initialStatus)
  const [paymentFilter, setPaymentFilter] = useState<string>('All')
  const [search, setSearch] = useState('')
  const [selectedOrderId, setSelectedOrderId] = useState<string>(initialOrderId)

  // Drawer editable fields
  const selectedOrder = useMemo<Order | null>(
    () => orders.find((o) => o.id === selectedOrderId) || null,
    [orders, selectedOrderId]
  )

  const [draftStatus, setDraftStatus] = useState<OrderStatus>('Pending')
  const [draftPaymentStatus, setDraftPaymentStatus] = useState<PaymentStatus>('Pending')
  const [draftTracking, setDraftTracking] = useState('')
  const [draftNote, setDraftNote] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (selectedOrder) {
      setDraftStatus(selectedOrder.status)
      setDraftPaymentStatus(selectedOrder.paymentStatus)
      setDraftTracking(selectedOrder.trackingNumber || '')
      setDraftNote('')
    }
  }, [selectedOrder])

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase()
    return [...orders]
      .filter((o) => (statusFilter === 'All' ? true : o.status === statusFilter))
      .filter((o) => (paymentFilter === 'All' ? true : o.paymentStatus === paymentFilter))
      .filter((o) => {
        if (!q) return true
        return (
          o.id.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.customerEmail.toLowerCase().includes(q) ||
          (o.trackingNumber || '').toLowerCase().includes(q) ||
          (o.shipping?.phone || '').toLowerCase().includes(q)
        )
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }, [orders, statusFilter, paymentFilter, search])

  const kpiCards = [
    { key: 'All', label: 'Total Orders', count: orderStats.total, icon: ShoppingBag, sub: formatBDT(orderStats.grossRevenue) },
    { key: 'Pending', label: 'Pending', count: orderStats.pending, icon: Clock, sub: 'Needs confirmation' },
    { key: 'Processing', label: 'Processing', count: orderStats.processing, icon: PackageCheck, sub: 'Packing at hub' },
    { key: 'Shipped', label: 'Shipped', count: orderStats.shipped, icon: Truck, sub: 'With courier' },
    { key: 'Delivered', label: 'Delivered', count: orderStats.delivered, icon: CheckCircle2, sub: 'Completed' },
    { key: 'Cancelled', label: 'Cancelled', count: orderStats.cancelled, icon: XCircle, sub: 'Void / Refunded' },
  ]

  const selectStatusTab = (nextStatus: string) => {
    setStatusFilter(nextStatus)
    if (nextStatus === 'All') {
      searchParams.delete('status')
    } else {
      searchParams.set('status', nextStatus)
    }
    setSearchParams(searchParams, { replace: true })
  }

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedOrder) return
    setSaving(true)
    try {
      await updateOrder(selectedOrder.id, {
        status: draftStatus,
        paymentStatus: draftPaymentStatus,
        trackingNumber: draftTracking.trim(),
        note: draftNote.trim(),
      })
      setDraftNote('')
    } finally {
      setSaving(false)
    }
  }

  const handleQuickStatus = async (order: Order, nextStatus: OrderStatus) => {
    await updateOrder(order.id, {
      status: nextStatus,
      paymentStatus: nextStatus === 'Delivered' && order.payment === 'cod' ? 'Paid' : order.paymentStatus,
    })
  }

  const copyOrderSummary = (order: Order) => {
    const lines = [
      `Order ${order.id} (${order.status})`,
      `Customer: ${order.customerName} · ${order.shipping?.phone || ''}`,
      `Address: ${order.shipping?.address || ''}, ${order.shipping?.area || ''}, ${order.shipping?.city || ''}`,
      `Tracking: ${order.trackingNumber}`,
      `Items:`,
      ...order.items.map((i) => `- ${i.name} x${i.qty} = ${formatBDT(i.price * i.qty)}`),
      `Total: ${formatBDT(order.total)} (${order.payment.toUpperCase()} - ${order.paymentStatus})`,
    ].join('\n')
    navigator.clipboard.writeText(lines)
    notify('info', 'Invoice summary copied', `${order.id} copied to clipboard`)
  }

  return (
    <div className="space-y-6">
      {/* Clickable Order Status Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        {kpiCards.map(({ key, label, count, icon: Icon, sub }) => {
          const active = statusFilter === key
          return (
            <button
              key={key}
              type="button"
              onClick={() => selectStatusTab(key)}
              className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                active
                  ? 'border-brand bg-brand text-white'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-xs font-semibold ${active ? 'text-white/80' : 'text-slate-500'}`}>
                  {label}
                </span>
                <Icon className={`w-4 h-4 ${active ? 'text-accent' : 'text-slate-400'}`} />
              </div>
              <p className={`text-2xl font-bold mt-2 font-mono tabular-nums ${active ? 'text-white' : 'text-slate-900'}`}>
                {count}
              </p>
              <p className={`text-[11px] mt-1 tabular-nums ${active ? 'text-white/75' : 'text-slate-500'}`}>
                {sub}
              </p>
            </button>
          )
        })}
      </div>

      {/* Filter & Search Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order ID, customer, phone, tracking..."
            className="input-field pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {['All', ...PAYMENT_STATUSES].map((pStatus) => (
              <button
                key={pStatus}
                type="button"
                onClick={() => setPaymentFilter(pStatus)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  paymentFilter === pStatus
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {pStatus === 'All' ? 'All Payments' : pStatus}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {filteredOrders.length === 0 ? (
          <div className="p-12 text-center">
            <ShoppingBag className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-800">No matching orders found</p>
            <p className="text-xs text-slate-500 mt-1">Try clearing your status filter or search query.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Order & Tracking</th>
                  <th className="py-3 px-4">Customer & City</th>
                  <th className="py-3 px-4">Items</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4">
                      <div className="font-mono font-semibold text-xs text-brand">{order.id}</div>
                      <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                        {order.trackingNumber} · {order.date}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{order.customerName}</div>
                      <div className="text-[11px] text-slate-500">
                        {order.shipping?.phone} · {order.shipping?.city || 'Dhaka'}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 font-mono tabular-nums">
                      {order.items.reduce((sum, i) => sum + Number(i.qty || 1), 0)} pcs
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-col items-start gap-1">
                        <PaymentStatusBadge status={order.paymentStatus} />
                        <span className="text-[11px] text-slate-500 uppercase font-mono">{order.payment}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={order.status}
                        onChange={(e) => handleQuickStatus(order, e.target.value as OrderStatus)}
                        aria-label={`Change status for ${order.id}`}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-brand focus:outline-none cursor-pointer"
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 tabular-nums">
                      {formatBDT(order.total)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedOrderId(order.id)}
                        className="btn-secondary text-xs px-2.5 py-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Manage</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Order Detail & Fulfillment Slide-Over Drawer */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]">
          <div className="w-full max-w-2xl bg-white h-full border-l border-slate-200 flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-base font-bold text-slate-900 font-mono">{selectedOrder.id}</h2>
                  <OrderStatusBadge status={selectedOrder.status} />
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Placed on {selectedOrder.date} · {selectedOrder.customerEmail}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyOrderSummary(selectedOrder)}
                  className="btn-secondary text-xs px-3 py-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Copy Summary</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOrderId('')}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                  aria-label="Close order drawer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Fulfillment Update Form */}
              <form onSubmit={handleSaveOrder} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4">
                <h3 className="text-sm font-bold text-slate-900">Update Fulfillment & Courier</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="label-field">Order Status</label>
                    <select
                      value={draftStatus}
                      onChange={(e) => setDraftStatus(e.target.value as OrderStatus)}
                      className="input-field"
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label-field">Payment Status</label>
                    <select
                      value={draftPaymentStatus}
                      onChange={(e) => setDraftPaymentStatus(e.target.value as PaymentStatus)}
                      className="input-field"
                    >
                      {PAYMENT_STATUSES.map((ps) => (
                        <option key={ps} value={ps}>{ps}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="label-field">Tracking Number</label>
                    <input
                      type="text"
                      value={draftTracking}
                      onChange={(e) => setDraftTracking(e.target.value)}
                      className="input-field font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="label-field">Timeline Note (optional)</label>
                  <input
                    type="text"
                    value={draftNote}
                    onChange={(e) => setDraftNote(e.target.value)}
                    placeholder="e.g. Dispatched via Steadfast Courier"
                    className="input-field"
                  />
                </div>
                <div className="flex justify-end">
                  <button type="submit" disabled={saving} className="btn-primary text-xs px-4 py-2">
                    {saving ? 'Saving...' : 'Save Order Update'}
                  </button>
                </div>
              </form>

              {/* Customer & Shipping */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-200 p-4">
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Customer & Delivery</h4>
                  <p className="text-sm font-bold text-slate-900">{selectedOrder.customerName}</p>
                  <p className="text-xs text-slate-600 mt-1">{selectedOrder.shipping?.phone}</p>
                  <p className="text-xs text-slate-600">{selectedOrder.customerEmail}</p>
                  <p className="text-xs text-slate-700 mt-2 leading-relaxed">
                    {selectedOrder.shipping?.address}
                    {selectedOrder.shipping?.area ? `, ${selectedOrder.shipping.area}` : ''}
                    {selectedOrder.shipping?.city ? `, ${selectedOrder.shipping.city}` : ''}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 p-4">
                  <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Payment Breakdown</h4>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Method</span>
                      <span className="font-mono font-semibold uppercase text-slate-900">{selectedOrder.payment}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Transaction ID</span>
                      <span className="font-mono text-slate-800">{selectedOrder.transactionId || '—'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Subtotal</span>
                      <span className="font-mono tabular-nums">{formatBDT(selectedOrder.subtotal)}</span>
                    </div>
                    {selectedOrder.discount > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>Discount {selectedOrder.couponCode ? `(${selectedOrder.couponCode})` : ''}</span>
                        <span className="font-mono tabular-nums">-{formatBDT(selectedOrder.discount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-slate-500">Shipping</span>
                      <span className="font-mono tabular-nums">
                        {selectedOrder.shippingFee === 0 ? 'Free' : formatBDT(selectedOrder.shippingFee)}
                      </span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-slate-200 font-bold text-sm text-slate-900">
                      <span>Grand Total</span>
                      <span className="font-mono tabular-nums">{formatBDT(selectedOrder.total)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Items Ordered */}
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Items ({selectedOrder.items.length})
                  </h4>
                </div>
                <div className="divide-y divide-slate-100">
                  {selectedOrder.items.map((item, idx) => (
                    <div key={`${item.id}-${idx}`} className="px-4 py-3 flex items-center gap-3">
                      <ImageWithFallback
                        src={item.image}
                        alt={item.name}
                        className="w-11 h-11 rounded-lg object-contain bg-slate-50 border border-slate-200 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 truncate">{item.name}</p>
                        <p className="text-xs text-slate-500 font-mono tabular-nums">
                          {formatBDT(item.price)} × {item.qty}
                        </p>
                      </div>
                      <span className="font-mono font-bold text-sm text-slate-900 tabular-nums shrink-0">
                        {formatBDT(item.price * item.qty)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Timeline */}
              <div className="rounded-xl border border-slate-200 p-4">
                <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">
                  Order Timeline
                </h4>
                <div className="space-y-3">
                  {(selectedOrder.timeline || []).map((ev, i) => (
                    <div key={i} className="flex items-start justify-between gap-3 text-xs pb-3 border-b border-slate-100 last:border-0 last:pb-0">
                      <div>
                        <span className="font-semibold text-slate-900">{ev.status}</span>
                        <p className="text-slate-600 mt-0.5">{ev.note}</p>
                      </div>
                      <span className="font-mono text-slate-400 shrink-0">{ev.date}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
