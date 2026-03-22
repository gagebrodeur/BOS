import { useState } from 'react'

const EXAMPLES = [
  'B2B trucking companies in Alberta with 20+ trucks needing ELD compliance software',
  'SaaS companies in Toronto with 10-50 employees raising Series A funding',
  'B2C homeowners in Calgary needing electrical panel upgrades',
  'E-commerce brands doing $500K+ revenue needing 3PL fulfillment services',
  'Dental clinics in Vancouver with 2+ locations needing practice management software',
]

export default function Sidebar({ onFindLeads, isLoading, leadsCount, onClearLeads, lastQuery }) {
  const [query, setQuery] = useState('')

  const handleSubmit = (e) => {
    e.preventDefault()
    if (query.trim() && !isLoading) {
      onFindLeads(query.trim())
    }
  }

  return (
    <aside className="w-72 bg-slate-900 text-white flex flex-col h-full shrink-0">
      {/* Logo */}
      <div className="px-5 py-5 border-b border-slate-800">
        <div className="flex items-center space-x-2.5">
          <div className="w-9 h-9 bg-gradient-to-br from-violet-500 to-purple-600 rounded-xl flex items-center justify-center text-lg shadow-lg">
            ⚡
          </div>
          <div>
            <h1 className="font-bold text-base text-white leading-tight">LeadForge AI</h1>
            <p className="text-slate-400 text-xs">Web search · AI scoring · Outreach</p>
          </div>
        </div>
      </div>

      {/* Search Form */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-2">
              Ideal Customer Profile
            </label>
            <textarea
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Describe your ideal customer...&#10;&#10;e.g. B2B logistics companies in Alberta with 20+ trucks needing compliance software"
              rows={6}
              disabled={isLoading}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2.5 text-sm text-white placeholder-slate-500 resize-none focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent disabled:opacity-50 transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading || !query.trim()}
            className="w-full bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 disabled:from-slate-700 disabled:to-slate-700 disabled:text-slate-500 text-white font-semibold py-2.5 rounded-xl text-sm transition-all flex items-center justify-center space-x-2 shadow-lg"
          >
            {isLoading ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                </svg>
                <span>Searching & scoring...</span>
              </>
            ) : (
              <>
                <span>🔍</span>
                <span>Find & Score Leads</span>
              </>
            )}
          </button>
        </form>

        {/* Stats */}
        {leadsCount > 0 && (
          <div className="bg-slate-800 rounded-xl p-3 border border-slate-700">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-400">Leads found</p>
                <p className="text-xl font-bold text-white">{leadsCount}</p>
              </div>
              <button
                onClick={onClearLeads}
                className="text-xs text-slate-500 hover:text-slate-300 transition-colors"
              >
                Clear all
              </button>
            </div>
            {lastQuery && (
              <p className="text-xs text-slate-500 mt-1.5 truncate" title={lastQuery}>
                Last: {lastQuery.slice(0, 50)}{lastQuery.length > 50 ? '...' : ''}
              </p>
            )}
          </div>
        )}

        {/* Examples */}
        <div>
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
            Example Queries
          </p>
          <div className="space-y-1.5">
            {EXAMPLES.map((example, i) => (
              <button
                key={i}
                onClick={() => setQuery(example)}
                disabled={isLoading}
                className="w-full text-left text-xs text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg px-3 py-2 transition-colors leading-relaxed disabled:opacity-50"
              >
                {example}
              </button>
            ))}
          </div>
        </div>

        {/* How it works */}
        <div className="bg-slate-800/50 rounded-xl p-3 border border-slate-800">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">How it works</p>
          <div className="space-y-1.5">
            {[
              { icon: '🌐', text: 'Web searches for real companies' },
              { icon: '🤖', text: 'AI scores fit, intent, budget & timing' },
              { icon: '✉', text: 'Generates personalized outreach' },
              { icon: '📌', text: 'Pipeline tracks deals through stages' },
            ].map((item, i) => (
              <div key={i} className="flex items-start space-x-2">
                <span className="text-xs mt-0.5">{item.icon}</span>
                <p className="text-xs text-slate-500">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="px-4 py-3 border-t border-slate-800">
        <p className="text-xs text-slate-600 text-center">
          Powered by Claude Opus 4.6 + Web Search
        </p>
      </div>
    </aside>
  )
}
