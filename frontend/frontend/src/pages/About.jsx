import React from 'react'
import { useSelector } from 'react-redux'
import { selectStaticPages } from '../slices/storeDataSlice'
import { Link } from 'react-router'
import Container from '../components/layout/Container'
import { site } from '../config/site'
import { useSEO } from '../hooks/useSEO'
import { useTranslation } from '../hooks/useTranslation'
import {
  FaTruck, FaShieldAlt, FaUndoAlt, FaHeadset, FaCheckCircle,
  FaBullseye, FaEye, FaHeart,
} from 'react-icons/fa'

const imgStore = 'https://images.unsplash.com/photo-1550009158-9ebf69173e03?auto=format&fit=crop&w=800&q=80'
const imgLogistics = 'https://images.unsplash.com/photo-1586528116311-ad8dd3c8310d?auto=format&fit=crop&w=800&q=80'
const imgCustomer = 'https://images.unsplash.com/photo-1512909006721-3d6018887383?auto=format&fit=crop&w=800&q=80'

const About = () => {
  const { t, language } = useTranslation()
  const about = useSelector(selectStaticPages)?.about
  // English copy is managed from the dashboard; Bangla keeps the translated defaults.
  const cms = about && language !== 'bn' ? about : null
  const tx = (cmsValue, key) => (cms && cmsValue ? cmsValue : t(key))

  useSEO({
    title: t('aboutUs'),
    description:
      'Learn about FunGearBD  a Bangladeshi online store bringing genuine gadgets, gaming gear and everyday tech to your doorstep with fast delivery and easy returns.',
  })

  const statIcons = [FaTruck, FaHeart, FaShieldAlt, FaUndoAlt]
  const defaultStats = [
    { icon: FaTruck, value: '50K+', label: t('statOrders') },
    { icon: FaHeart, value: '30K+', label: t('statCustomers') },
    { icon: FaShieldAlt, value: '100%', label: t('statGenuine') },
    { icon: FaUndoAlt, value: '7 Days', label: t('statReturns') },
  ]
  const stats = Array.isArray(about?.stats) && about.stats.length > 0
    ? about.stats.map((s, i) => ({
        icon: statIcons[i % statIcons.length],
        value: s.value,
        label: cms ? s.label : defaultStats[i]?.label || s.label,
      }))
    : defaultStats
  const whyPoints = cms && Array.isArray(cms.whyPoints) && cms.whyPoints.length > 0
    ? cms.whyPoints
    : [t('whyPoint1'), t('whyPoint2'), t('whyPoint3'), t('whyPoint4'), t('whyPoint5')]

  const values = [
    { icon: FaShieldAlt, title: t('valGenuineTitle'), text: t('valGenuineText') },
    { icon: FaTruck, title: t('valDeliveryTitle'), text: t('valDeliveryText') },
    { icon: FaHeadset, title: t('valSupportTitle'), text: t('valSupportText') },
    { icon: FaUndoAlt, title: t('valReturnsTitle'), text: t('valReturnsText') },
  ]

  return (
    <>
      {/* Hero */}
      <Container className="py-12 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 items-center">
          <div>
            <span className="inline-block bg-accent/20 text-accent-dark text-xs font-semibold uppercase tracking-wider px-3 py-1.5 rounded-full font-pop mb-4">
              {tx(cms?.badge, 'aboutBadge')}
            </span>
            <h1 className="font-pop text-3xl sm:text-4xl font-bold text-primary leading-tight mb-5">
              {tx(cms?.heroTitle, 'aboutHeroTitle')}
            </h1>
            <p className="font-pop text-gray-600 leading-relaxed mb-4">
              {tx(cms?.heroParagraph1, 'aboutHeroP1')}
            </p>
            <p className="font-pop text-gray-600 leading-relaxed mb-8">
              {tx(cms?.heroParagraph2, 'aboutHeroP2')}
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/shop" className="btn-primary px-7 py-3 text-sm">{t('shopNow')}</Link>
              <Link to="/contact" className="btn-outline px-7 py-3 text-sm">{t('contactUs')}</Link>
            </div>
          </div>
          <img
            src={about?.heroImage || imgStore}
            alt={`${site.name} store`}
            className="rounded-2xl w-full h-72 sm:h-96 object-cover shadow-lg"
          />
        </div>
      </Container>

      {/* Stats */}
      <div className="bg-primary py-12">
        <Container>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
            {stats.map(({ icon: Icon, value, label }) => (
              <div key={label} className="text-center">
                <div className="inline-flex p-4 bg-white/10 rounded-full mb-4 text-accent">
                  <Icon className="text-2xl" />
                </div>
                <h3 className="font-pop text-2xl sm:text-3xl font-bold text-white">{value}</h3>
                <p className="font-pop text-sm text-white/60 mt-1">{label}</p>
              </div>
            ))}
          </div>
        </Container>
      </div>

      {/* Story */}
      <Container className="py-14 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-14 items-center">
          <img
            src={about?.storyImage || imgLogistics}
            alt={t('ourStory')}
            className="rounded-2xl w-full h-72 sm:h-80 object-cover"
          />
          <div>
            <h2 className="font-pop text-2xl sm:text-3xl font-bold mb-4">{tx(cms?.storyTitle, 'ourStory')}</h2>
            <p className="font-pop text-gray-600 leading-relaxed mb-4">
              {tx(cms?.storyParagraph1, 'storyP1')}
            </p>
            <p className="font-pop text-gray-600 leading-relaxed">
              {tx(cms?.storyParagraph2, 'storyP2')}
            </p>
          </div>
        </div>
      </Container>

      {/* Mission & Vision */}
      <div className="bg-gry py-14 sm:py-16">
        <Container>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl p-8 border border-gray-100">
              <span className="w-12 h-12 rounded-full bg-primary text-white flex items-center justify-center mb-4">
                <FaBullseye size={20} />
              </span>
              <h3 className="font-pop text-xl font-bold mb-3">{t('ourMission')}</h3>
              <p className="font-pop text-gray-600 leading-relaxed text-sm">
                {tx(cms?.mission, 'missionDesc')}
              </p>
            </div>
            <div className="bg-white rounded-2xl p-8 border border-gray-100">
              <span className="w-12 h-12 rounded-full bg-accent text-primary flex items-center justify-center mb-4">
                <FaEye size={20} />
              </span>
              <h3 className="font-pop text-xl font-bold mb-3">{t('ourVision')}</h3>
              <p className="font-pop text-gray-600 leading-relaxed text-sm">
                {tx(cms?.vision, 'visionDesc')}
              </p>
            </div>
          </div>
        </Container>
      </div>

      {/* Values */}
      <Container className="py-14 sm:py-16">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2 className="font-pop text-2xl sm:text-3xl font-bold mb-3">{t('whatWeStandFor')}</h2>
          <p className="font-pop text-gray-500 text-sm">{t('valuesSubtitle')}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {values.map(({ icon: Icon, title, text }) => (
            <div key={title} className="text-center p-6 rounded-2xl border border-gray-100 hover:border-primary hover:shadow-md transition-all">
              <span className="w-14 h-14 mx-auto rounded-full bg-gry text-primary flex items-center justify-center mb-4">
                <Icon size={22} />
              </span>
              <h3 className="font-pop font-semibold text-base mb-2">{title}</h3>
              <p className="font-pop text-sm text-gray-500 leading-relaxed">{text}</p>
            </div>
          ))}
        </div>
      </Container>

      {/* Why choose us */}
      <div className="bg-primary py-14 sm:py-16">
        <Container>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div>
              <h2 className="font-pop text-2xl sm:text-3xl font-bold text-white mb-5">
                {t('whyChooseUs')}
              </h2>
              <ul className="space-y-3">
                {whyPoints.map((point) => (
                  <li key={point} className="flex items-start gap-3 text-white/85 font-pop text-sm">
                    <FaCheckCircle className="text-accent mt-0.5 shrink-0" size={15} />
                    {point}
                  </li>
                ))}
              </ul>
              <Link to="/shop" className="btn-accent px-7 py-3 text-sm mt-8 inline-flex">
                {t('exploreStore')}
              </Link>
            </div>
            <img
              src={imgCustomer}
              alt="Happy customer"
              className="rounded-2xl w-full h-72 sm:h-96 object-cover"
            />
          </div>
        </Container>
      </div>
    </>
  )
}

export default About
