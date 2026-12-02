import React from 'react'
import { Outlet, useLocation } from 'react-router'
import { useSelector } from 'react-redux'
import { FaBullhorn, FaTools, FaWhatsapp } from 'react-icons/fa'
import Container from './layout/Container'
import { selectSiteSettings } from '../slices/storeDataSlice'
import { useTranslation } from '../hooks/useTranslation'
import { site, whatsappLink } from '../config/site'
import SearchBar from '../components/SearchBar'
import Navbar from './Navbar'
import Footer from './Footer'
import Breadcrumb from './Breadcrumb'
import FloatingCart from './FloatingCart'
import FloatingSocial from './FloatingSocial'

const hideBreadcrumb = ['/', '/login', '/registration', '/forgot-password', '/reset-password', '/otp']

const MainlayOut = () => {
  const { pathname } = useLocation()
  const settings = useSelector(selectSiteSettings)
  const { t } = useTranslation()
  const showAnnouncement = settings?.announcementActive !== false && Boolean(settings?.announcementBar?.trim())
  const maintenance = Boolean(settings?.maintenanceMode)

  return (
    <div className="flex min-h-screen flex-col">
      {showAnnouncement && (
        <div className="bg-accent text-primary text-xs sm:text-sm font-pop font-semibold">
          <Container>
            <p className="flex items-center justify-center gap-2 py-2 text-center">
              <FaBullhorn className="shrink-0" /> {settings.announcementBar}
            </p>
          </Container>
        </div>
      )}
      <header className="sticky top-0 z-40 shadow-sm">
        <SearchBar />
        <Navbar />
      </header>

      {!hideBreadcrumb.includes(pathname) && <Breadcrumb />}

      <main className="flex-1">
        {maintenance ? (
          <Container className="py-20 sm:py-28 text-center font-pop">
            <span className="w-16 h-16 mx-auto rounded-full bg-accent/20 text-primary flex items-center justify-center text-2xl mb-6">
              <FaTools />
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-primary mb-3">{t('maintenanceTitle')}</h1>
            <p className="text-sm text-gray-500 max-w-lg mx-auto mb-8">{t('maintenanceDesc')}</p>
            <div className="flex flex-wrap justify-center gap-3">
              <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className="btn-primary px-7 py-3 text-sm">
                <FaWhatsapp /> WhatsApp
              </a>
              <a href={site.contact.phoneHref} className="btn-outline px-7 py-3 text-sm">{site.contact.phone}</a>
            </div>
          </Container>
        ) : (
          <Outlet />
        )}
      </main>

      <Footer />
      <FloatingCart />
      <FloatingSocial />
    </div>
  )
}

export default MainlayOut
