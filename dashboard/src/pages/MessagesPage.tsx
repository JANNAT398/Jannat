import React, { useMemo, useState } from 'react'
import { Search, Inbox, Mail, Phone, Trash2, Reply, Archive, CheckCheck } from 'lucide-react'
import { useAdmin } from '../context/AdminContext'
import { formatShortDate, formatTimeAgo } from '../utils/format'
import type { ContactMessage, ContactMessageStatus } from '../types/admin'

const STATUS_STYLES: Record<ContactMessageStatus, string> = {
  new: 'bg-amber-50 text-amber-800 border-amber-200',
  read: 'bg-sky-50 text-sky-800 border-sky-200',
  replied: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  archived: 'bg-slate-100 text-slate-600 border-slate-200',
}

export const MessagesPage: React.FC = () => {
  const { messages, updateMessage, deleteMessage, settings } = useAdmin()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | ContactMessageStatus>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [noteDraft, setNoteDraft] = useState('')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return [...messages]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .filter((m) => (statusFilter === 'all' ? true : m.status === statusFilter))
      .filter(
        (m) =>
          !q ||
          m.name.toLowerCase().includes(q) ||
          m.email.toLowerCase().includes(q) ||
          m.subject.toLowerCase().includes(q) ||
          m.message.toLowerCase().includes(q)
      )
  }, [messages, search, statusFilter])

  const selected = messages.find((m) => m.id === selectedId) || null

  const openMessage = (m: ContactMessage) => {
    setSelectedId(m.id)
    setNoteDraft(m.adminNote || '')
    if (m.status === 'new') updateMessage(m.id, { status: 'read' })
  }

  const replyHref = (m: ContactMessage) =>
    `mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject || 'Your message to ' + (settings.name || 'FunGearBD')}`)}`

  const counts = {
    all: messages.length,
    new: messages.filter((m) => m.status === 'new').length,
    read: messages.filter((m) => m.status === 'read').length,
    replied: messages.filter((m) => m.status === 'replied').length,
    archived: messages.filter((m) => m.status === 'archived').length,
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Contact Messages ({messages.length})</h2>
        <p className="text-xs text-slate-500">
          Messages submitted from the storefront Contact page. Mark them as read, replied or archived.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, subject..."
            className="input-field pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          {(['all', 'new', 'read', 'replied', 'archived'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize cursor-pointer ${
                statusFilter === st ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              {st} ({counts[st]})
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-12 text-center">
              <Inbox className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-800">No messages</p>
              <p className="text-xs text-slate-500 mt-1">New Contact page submissions will appear here.</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
              {filtered.map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => openMessage(m)}
                    className={`w-full text-left p-4 hover:bg-slate-50 cursor-pointer ${selectedId === m.id ? 'bg-slate-50' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-sm truncate ${m.status === 'new' ? 'font-bold text-slate-900' : 'font-semibold text-slate-700'}`}>
                        {m.name}
                      </span>
                      <span className="text-[11px] text-slate-400 whitespace-nowrap">{formatTimeAgo(m.createdAt)}</span>
                    </div>
                    <p className="text-xs font-medium text-slate-700 truncate mt-0.5">{m.subject || '(No subject)'}</p>
                    <p className="text-xs text-slate-500 line-clamp-2 mt-1">{m.message}</p>
                    <span className={`inline-flex mt-2 px-2 py-0.5 rounded-md border text-[11px] font-semibold capitalize ${STATUS_STYLES[m.status]}`}>
                      {m.status}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="lg:col-span-3 rounded-xl border border-slate-200 bg-white p-5">
          {!selected ? (
            <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center">
              <Mail className="w-8 h-8 text-slate-300 mb-2" />
              <p className="text-sm font-semibold text-slate-800">Select a message to read it</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{selected.subject || '(No subject)'}</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    {selected.name} · {formatShortDate(selected.createdAt)}
                  </p>
                </div>
                <span className={`inline-flex px-2.5 py-1 rounded-md border text-xs font-semibold capitalize ${STATUS_STYLES[selected.status]}`}>
                  {selected.status}
                </span>
              </div>

              <div className="flex flex-wrap gap-3 text-xs text-slate-600">
                <a href={`mailto:${selected.email}`} className="inline-flex items-center gap-1.5 hover:text-brand">
                  <Mail className="w-3.5 h-3.5" /> {selected.email}
                </a>
                {selected.phone && (
                  <a href={`tel:${selected.phone}`} className="inline-flex items-center gap-1.5 hover:text-brand">
                    <Phone className="w-3.5 h-3.5" /> {selected.phone}
                  </a>
                )}
              </div>

              <p className="text-sm text-slate-800 whitespace-pre-line rounded-lg bg-slate-50 border border-slate-100 p-4">
                {selected.message}
              </p>

              <div>
                <label className="label-field">Internal note</label>
                <textarea
                  rows={2}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Add a private note for your team..."
                  className="input-field text-xs"
                />
                <button
                  type="button"
                  onClick={() => updateMessage(selected.id, { adminNote: noteDraft.trim() })}
                  className="btn-secondary text-xs px-3 py-1.5 mt-2"
                >
                  Save note
                </button>
              </div>

              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                <a
                  href={replyHref(selected)}
                  onClick={() => updateMessage(selected.id, { status: 'replied' })}
                  className="btn-primary text-xs px-3 py-2"
                >
                  <Reply className="w-3.5 h-3.5" /> Reply by email
                </a>
                <button
                  type="button"
                  onClick={() => updateMessage(selected.id, { status: 'replied' })}
                  className="btn-secondary text-xs px-3 py-2"
                >
                  <CheckCheck className="w-3.5 h-3.5" /> Mark replied
                </button>
                <button
                  type="button"
                  onClick={() => updateMessage(selected.id, { status: selected.status === 'archived' ? 'read' : 'archived' })}
                  className="btn-secondary text-xs px-3 py-2"
                >
                  <Archive className="w-3.5 h-3.5" /> {selected.status === 'archived' ? 'Unarchive' : 'Archive'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Delete this message permanently?')) {
                      deleteMessage(selected.id)
                      setSelectedId(null)
                    }
                  }}
                  className="btn-danger text-xs px-3 py-2"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Delete
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
