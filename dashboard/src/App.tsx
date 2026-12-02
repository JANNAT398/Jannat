import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AdminProvider } from './context/AdminContext'
import { AdminLayout } from './components/layout/AdminLayout'
import { OverviewPage } from './pages/OverviewPage'
import { OrdersPage } from './pages/OrdersPage'
import { ProductsPage } from './pages/ProductsPage'
import { CategoriesPage } from './pages/CategoriesPage'
import { StorefrontCmsPage } from './pages/StorefrontCmsPage'
import { CouponsPage } from './pages/CouponsPage'
import { ReviewsQnaPage } from './pages/ReviewsQnaPage'
import { ContentPage } from './pages/ContentPage'
import { CustomersPage } from './pages/CustomersPage'
import { SettingsPage } from './pages/SettingsPage'
import { MessagesPage } from './pages/MessagesPage'
import { ReportsPage } from './pages/ReportsPage'

export function App() {
  return (
    <AdminProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AdminLayout />}>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/orders" element={<OrdersPage />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/categories" element={<CategoriesPage />} />
            <Route path="/storefront-cms" element={<StorefrontCmsPage />} />
            <Route path="/coupons" element={<CouponsPage />} />
            <Route path="/reviews" element={<ReviewsQnaPage />} />
            <Route path="/content" element={<ContentPage />} />
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/messages" element={<MessagesPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AdminProvider>
  )
}

export default App
