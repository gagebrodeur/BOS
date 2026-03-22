import { useState } from 'react'

const CHANNELS = [
  { id: 'email', label: 'Email', icon: '📧', desc: 'Cold email with subject line' },
  { id: 'linkedin', label: 'LinkedIn DM', icon: '💼', desc: 'Connection request message' },
  { id: 'sms', label: 'SMS', icon: '📱', desc: '160-char text message' },
  { id: 'cold-call', label: 'Cold Call Script', icon: '📞', desc: 'Full script with objections' },
]

const TONES = [
  { id: 'professional', label: 'Professional', desc: 'Formal & ROI-focused' },
  { id: 'casual', label: 'Casual', desc: 'Friendly & conversational' },
  { id: 'direct', label: 'Direct', desc: 'No fluff, straight to value' },
  { id: 'consultative', label: 'Consultative', desc: 'Question-led, advisory' },
]

function ScoreChip({ score }) {
  const color = score >= 80 ? 'bg-emerald-100 text-emerald-700' : score >= 60 ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'
  return (
    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${color}`}>{score}</span>
  )
}

export default function OutreachPanel({ leads }) {
  const [selectedLeadId, setSelectedLeadId] = useState('')
  const [channel, setChannel] = useState('email')
  const [tone, setTone] = useState('professional')
  const [message, setMessage] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState(null)
  const [copied, setCopied] = useState(false)

  const selectedLead = leads.find(l => l.id === selectedLeadId)

  const handleGenerate = async () => {
    if (!selectedLead || isGenerating) return

    setIsGenerating(true)
    setMessage('')
    setError(null)

    try {
      const res = await fetch('/api/outreach/draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lead: selectedLead, channel, tone })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to generate message')
      setMessage(data.message || '')
    } catch (err) {
      setError(err.message)
    } finally {
      setIsGenerating(false)
    }
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(message)
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-slate-900">Outreach Generator</h2>
        <p className="text-sm text-slate-500 mt-1">Generate personalized outreach messages powered by Claude AI</p>
      </div>

      <div className="grid grid-cols-5 gap-6">
        {/* Config - 2 cols */}
        <div className="col-span-2 space-y-5">
          {/* Lead Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">
              Select Lead
            </label>
            {leads.length === 0 ? (
              <div className="border border-dashed border-slate-300 rounded-xl p-4 text-center">
                <p className="text-sm text-slate-400">No leads yet</p>
                <p className="text-xs text-slate-400 mt-0.5">Find leads from the sidebar first</p>
              </div>
            ) : (
              <select
                value={selectedLeadId}
                onChange={e => { setSelectedLeadId(e.target.value); setMessage('') }}
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white"
              >
                <option value="">Choose a lead...</option>
                {[...leads].sort((a, b) => b.score - a.score).map(lead => (
                  <option key={lead.id} value={lead.id}>
                    {lead.name} — Score {lead.score}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Lead Preview */}
          {selectedLead && (
            <div className="bg-gradient-to-br from-violet-50 to-purple-50 rounded-xl p-4 border border-violet-200">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-slate-900 text-sm">{selectedLead.name}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{selectedLead.location}</p>
                </div>
                <ScoreChip score={selectedLead.score} />
              </div>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed line-clamp-2">{selectedLead.description}</p>
              <div className="flex flex-wrap gap-1 mt-2">
                {(selectedLead.tags || []).slice(0, 3).map(tag => (
                  <span key={tag} className="text-xs bg-white/70 text-slate-600 px-2 py-0.5 rounded-full border border-violet-200">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Channel */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">
              Channel
            </label>
            <div className="grid grid-cols-2 gap-2">
              {CHANNELS.map(c => (
                <button
                  key={c.id}
                  onClick={() => { setChannel(c.id); setMessage('') }}
                  className={`flex items-center space-x-2 px-3 py-2.5 rounded-xl border text-sm transition-all ${
                    channel === c.id
                      ? 'bg-violet-600 text-white border-violet-600 shadow-md'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  <span>{c.icon}</span>
                  <div className="text-left min-w-0">
                    <p className="font-medium text-xs leading-tight">{c.label}</p>
                    <p className={`text-xs leading-tight ${channel === c.id ? 'text-white/70' : 'text-slate-400'}`}>
                      {c.desc}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Tone */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">
              Tone
            </label>
            <div className="grid grid-cols-2 gap-2">
              {TONES.map(t => (
                <button
                  key={t.id}
                  onClick={() => { setTone(t.id); setMessage('') }}
                  className={`px-3 py-2 rounded-xl border text-xs transition-all text-left ${
                    tone === t.id
                      ? 'bg-violet-600 text-white border-violet-600 shadow-md'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <p className="font-medium">{t.label}</p>
                  <p className={`text-xs ${tone === t.id ? 'text-white/70' : 'text-slate-400'}`}>{t.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Generate Button */}
          <button
            onClick={handleGenerate}
            disabled={!selectedLead || isGenerating}
            className="w-full bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-400 text-white font-semibold py-3 rounded-xl text-sm transition-all flex items-center justify-center space-x-2 shadow-lg disabled:shadow-none"
          >
            {isGenerating ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                </svg>
                <span>Generating message...</span>
              </>
            ) : (
              <>
                <span>✨</span>
                <span>Generate {CHANNELS.find(c => c.id === channel)?.label}</span>
              </>
            )}
          </button>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3">
              <p className="text-xs text-red-700">{error}</p>
            </div>
          )}
        </div>

        {/* Output - 3 cols */}
        <div className="col-span-3 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
              Generated Message
            </label>
            {message && (
              <button
                onClick={handleCopy}
                className={`flex items-center space-x-1.5 text-xs px-3 py-1.5 rounded-lg transition-all ${
                  copied
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <span>{copied ? '✓' : '📋'}</span>
                <span>{copied ? 'Copied!' : 'Copy to clipboard'}</span>
              </button>
            )}
          </div>

          <div className="flex-1 border border-slate-200 rounded-xl overflow-hidden bg-white shadow-sm" style={{ minHeight: '480px' }}>
            {isGenerating ? (
              <div className="flex flex-col items-center justify-center h-full text-center p-8">
                <div className="relative mb-4">
                  <div className="w-12 h-12 border-4 border-violet-100 rounded-full"></div>
                  <div className="w-12 h-12 border-4 border-violet-600 border-t-transparent rounded-full animate-spin absolute top-0"></div>
                </div>
                <p className="text-slate-700 font-medium">Claude is crafting your message...</p>
                <p className="text-slate-400 text-sm mt-1">Personalizing for {selectedLead?.name}</p>
              </div>
            ) : message ? (
              <div className="h-full flex flex-col">
                <div className="flex items-center px-4 py-2.5 bg-slate-50 border-b border-slate-200 gap-2">
                  <span className="text-sm">{CHANNELS.find(c => c.id === channel)?.icon}</span>
                  <span className="text-xs text-slate-500 font-medium">
                    {CHANNELS.find(c => c.id === channel)?.label} · {TONES.find(t => t.id === tone)?.label} tone · {selectedLead?.name}
                  </span>
                </div>
                <textarea
                  value={message}
                  onChange={e => setMessage(e.target.value)}
                  className="flex-1 p-4 text-sm text-slate-700 resize-none focus:outline-none font-mono leading-relaxed"
                  style={{ minHeight: '420px' }}
                />
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center p-8">
                <div className="text-5xl mb-4">
                  {CHANNELS.find(c => c.id === channel)?.icon || '✉'}
                </div>
                <p className="text-slate-700 font-medium">
                  {selectedLead ? 'Click Generate to create your message' : 'Select a lead to get started'}
                </p>
                <p className="text-slate-400 text-sm mt-1">
                  {selectedLead
                    ? `Claude will write a personalized ${channel} for ${selectedLead.name}`
                    : 'Choose a lead from the dropdown above'
                  }
                </p>
              </div>
            )}
          </div>

          {message && (
            <div className="mt-3 flex items-center gap-2">
              <button
                onClick={() => { setMessage(''); }}
                className="text-xs text-slate-400 hover:text-slate-600 transition-colors"
              >
                ↺ Regenerate
              </button>
              <span className="text-slate-300">·</span>
              <span className="text-xs text-slate-400">{message.length} characters</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
