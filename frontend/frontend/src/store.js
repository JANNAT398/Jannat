import { configureStore, createListenerMiddleware, isAnyOf } from '@reduxjs/toolkit'
import cartReducer from './slices/cartSlice'
import wishlistReducer from './slices/wishlistSlice'
import authReducer, { addAddress, deleteAddress, setDefaultAddress, updateAddress, updateProfile } from './slices/authSlice'
import { syncCustomerProfile } from './services/authService'
import orderReducer from './slices/orderSlice'
import appSettingsReducer from './slices/appSettingsSlice'
import productReducer from './slices/productSlice'
import storeDataReducer from './slices/storeDataSlice'

const profileSync = createListenerMiddleware()
profileSync.startListening({
  matcher: isAnyOf(updateProfile, addAddress, updateAddress, deleteAddress, setDefaultAddress),
  effect: async (_action, api) => {
    const previousEmail = api.getOriginalState().auth.user?.email
    try {
      await syncCustomerProfile(api.getState().auth.user, previousEmail)
    } catch (err) {
      console.warn('Profile sync failed:', err.message)
    }
  },
})

export const store = configureStore({
  reducer: {
    cart: cartReducer,
    wishlist: wishlistReducer,
    auth: authReducer,
    orders: orderReducer,
    appSettings: appSettingsReducer,
    products: productReducer,
    storeData: storeDataReducer,
  },
  middleware: (getDefault) => getDefault().prepend(profileSync.middleware),
})
