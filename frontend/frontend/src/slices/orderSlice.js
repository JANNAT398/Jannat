import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { ensureSeededStorage, readStorage, STORAGE_KEYS, writeStorage } from '../services/storageService'
import { backendRequest, isBackendEnabled } from '../api/backend'

ensureSeededStorage()

const formatToday = () =>
  new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

const normalizeOrder = (order) => {
  const status = order.status || 'Pending'
  const payment = order.payment || 'cod'
  return {
    trackingNumber: order.trackingNumber || `SF-BD-${String(order.id || '').slice(-6)}`,
    paymentStatus: order.paymentStatus || (payment === 'cod' ? (status === 'Delivered' ? 'Paid' : 'Pending') : 'Paid'),
    transactionId: order.transactionId || (payment === 'cod' ? `COD-${String(order.id || '').slice(-5)}` : `TXN-${String(order.id || '').slice(-6)}`),
    createdAt: order.createdAt || new Date().toISOString(),
    customerName:
      order.customerName ||
      (order.shipping ? `${order.shipping.firstName || ''} ${order.shipping.lastName || ''}`.trim() : 'Customer'),
    customerEmail: order.customerEmail || order.shipping?.email || '',
    timeline: Array.isArray(order.timeline) && order.timeline.length > 0
      ? order.timeline
      : [
          {
            status,
            date: order.date || formatToday(),
            note: 'Order received by FunGearBD.',
          },
        ],
    ...order,
    status,
  }
}

const loadOrders = () => {
  const saved = readStorage(STORAGE_KEYS.ORDERS, [])
  return Array.isArray(saved) ? saved.map(normalizeOrder) : []
}

const saveOrders = (orders) => writeStorage(STORAGE_KEYS.ORDERS, orders)

/** Places the order on the backend (server recalculates totals & stock). */
export const placeOrder = createAsyncThunk('orders/placeOrder', async (order, { rejectWithValue }) => {
  if (!isBackendEnabled()) return order
  try {
    return await backendRequest('/orders', { method: 'POST', body: order })
  } catch (err) {
    return rejectWithValue(err.message)
  }
})

/** Loads the signed-in customer's orders (status updates made by the admin). */
export const fetchCustomerOrders = createAsyncThunk('orders/fetchCustomerOrders', async ({ userId, email }) => {
  if (!isBackendEnabled()) return null
  const params = new URLSearchParams()
  if (userId) params.set('userId', userId)
  if (email) params.set('email', email)
  return backendRequest(`/orders?${params.toString()}`)
})

export const cancelOrder = createAsyncThunk('orders/cancelOrder', async (payload, { dispatch, rejectWithValue }) => {
  if (isBackendEnabled()) {
    try {
      await backendRequest(`/orders/${encodeURIComponent(payload.id)}/cancel`, {
        method: 'PATCH',
        body: { userId: payload.userId, email: payload.email },
      })
    } catch (err) {
      return rejectWithValue(err.message)
    }
  }
  dispatch(orderSlice.actions.cancelCustomerOrder(payload))
  return payload.id
})

const orderSlice = createSlice({
  name: 'orders',
  initialState: { list: loadOrders() },
  reducers: {
    addOrder: (state, action) => {
      const normalized = normalizeOrder(action.payload)
      state.list.unshift(normalized)
      saveOrders(state.list)
    },
    cancelCustomerOrder: (state, action) => {
      const { id, userId, email } = action.payload
      const order = state.list.find((o) => o.id === id)
      if (!order) return
      const ownsOrder =
        (userId && order.userId === userId) ||
        (email && order.customerEmail?.toLowerCase() === email.toLowerCase())
      if (!ownsOrder) return
      if (!['Pending', 'Processing'].includes(order.status)) return
      order.status = 'Cancelled'
      if (order.paymentStatus === 'Paid') {
        order.paymentStatus = 'Refunded'
      }
      order.timeline = [
        ...(order.timeline || []),
        {
          status: 'Cancelled',
          date: formatToday(),
          note: 'Cancelled by customer.',
        },
      ]
      saveOrders(state.list)
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(placeOrder.fulfilled, (state, action) => {
        const normalized = normalizeOrder(action.payload)
        state.list = [normalized, ...state.list.filter((o) => o.id !== normalized.id)]
        saveOrders(state.list)
      })
      .addCase(fetchCustomerOrders.fulfilled, (state, action) => {
        if (!Array.isArray(action.payload)) return
        const { userId, email } = action.meta.arg
        const mine = (o) =>
          (userId && o.userId === userId) ||
          (email && o.customerEmail?.toLowerCase() === email.toLowerCase())
        const serverOrders = action.payload.map(normalizeOrder)
        const serverIds = new Set(serverOrders.map((o) => o.id))
        state.list = [...serverOrders, ...state.list.filter((o) => !serverIds.has(o.id) && !mine(o))]
        saveOrders(state.list)
      })
  },
})

export const { addOrder, cancelCustomerOrder } = orderSlice.actions

export const selectOrders = (state) => state.orders.list

export const selectCustomerOrders = (state) => {
  const user = state.auth?.user
  if (!user) return []
  return state.orders.list.filter(
    (o) =>
      (user.id && o.userId === user.id) ||
      (user.email && o.customerEmail?.toLowerCase() === user.email.toLowerCase()) ||
      (user.email && o.shipping?.email?.toLowerCase() === user.email.toLowerCase())
  )
}

export const selectOrderById = (id) => (state) =>
  state.orders.list.find((o) => o.id === id)

export default orderSlice.reducer
