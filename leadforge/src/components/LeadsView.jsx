import { useState, useMemo } from 'react'

const STAGES = ['all', 'new', 'contacted', 'qualified', 'closed']

const STAGE_COLORS = {
  new: 'bg-blue-100 text-blue-700',
  contacted: 'bg-amber-100 text-amber-700',
  qualified: 'bg-emerald-100 text-emerald-700',
  closed: 'bg-purple-100 text-purple-700',
}

function ScoreBadge({ score }) {
  const color = score >= 80
    ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
    : score >= 60
      ? 'bg-amber-50 text-amber-700 ring-amber-200'
      : 'bg-red-50 text-red-700 ring-red-200'
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold ring-1 ${color}`}>
      {score}
    </span>
  )
}

function EmptyState({ isLoading }) {
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-64">
        <div className="relative">
          <div className="w-12 h-12 border-4 border-violet-100 rounded-full"></div>
          <div className="w-12 h-12 border-4 border-violet-600 border-t-transparent rounded-full animate-spin absolute top-0"></div>
        </div>
        <p className="text-slate-500 mt-4 font-medium">Searching the web for leads...</p>
        <p className="text-slate-400 text-sm mt-1">Claude is researching and scoring your leads</p>
      </div>
    )
  }
  return (
    <div className="flex flex-col items-center justify-center h-64">
      <div className="text-5xl mb-4">🔍</div>
      <p className="text-slate-700 font-semibold text-lg">No leads yet</p>
      <p className="text-slate-400 text-sm mt-1">Describe your ideal customer in the sidebar and click Find & Score Leads</p>
    </div>
  )
}

export default function LeadsView({ leads, onSelectLead, onUpdateStage, isLoading, selectedLeadId }) {
  const [stageFilter, setStageFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState('score-desc')

  const stats = useMemo(() => {
    const total = leads.length
    const avgScore = total ? Math.round(leads.reduce((s, l) => s + l.score, 0) / total) : 0
    const byStage = leads.reduce((acc, l) => {
      acc[l.stage] = (acc[l.stage] || 0) + 1
      return acc
    }, {})
    const hotLeads = leads.filter(l => l.score >= 80).length
    return { total, avgScore, byStage, hotLeads }
  }, [leads])

  const filtered = useMemo(() => {
    let result = [...leads]

    if (stageFilter !== 'all') {
      result = result.filter(l => l.stage === stageFilter)
    }

    if (search.trim()) {
      const q = search.toLowerCase()
      result = result.filter(l =>
        l.name.toLowerCase().includes(q) ||
        l.location?.toLowerCase().includes(q) ||
        l.description?.toLowerCase().includes(q) ||
        l.type?.toLowerCase().includes(q) ||
        (l.tags || []).some(t => t.toLowerCase().includes(q))
      )
    }

    const [field, dir] = sortBy.split('-')
    result.sort((a, b) => {
      let diff = 0
      if (field === 'score') diff = a.score - b.score
      else if (field === 'name') diff = a.name.localeCompare(b.name)
      return dir === 'desc' ? -diff : diff
    })

    return result
  }, [leads, stageFilter, search, sortBy])

  return (
    <div className="p-6 space-y-5">
      {/* Stats Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Leads', value: stats.total, icon: '👥', color: 'text-slate-900' },
          { label: 'Avg Score', value: stats.total ? `${stats.avgScore}/100` : '—', icon: '⭐', color: 'text-violet-700' },
          { label: 'Hot Leads (80+)', value: stats.hotLeads, icon: '🔥', color: 'text-emerald-700' },
          { label: 'Qualified', value: stats.byStage.qualified || 0, icon: '✅', color: 'text-blue-700' },
        ].map(stat => (
          <div key={stat.label} className="bg-white rounded-xl p-4 border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs text-slate-500">{stat.label}</p>
              <span className="text-sm">{stat.icon}</span>
            </div>
            <p className={`text-2xl font-bold ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <input
            type="text"
            placeholder="Search leads..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 bg-white w-48"
          />
          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs">🔍</span>
        </div>

        <div className="flex items-center gap-1">
          {STAGES.map(s => (
            <button
              key={s}
              onClick={() => setStageFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                stageFilter === s
                  ? 'bg-violet-600 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {s === 'all' ? `All (${leads.length})` : `${s} (${stats.byStage[s] || 0})`}
            </button>
          ))}
        </div>

        <select
          value={sortBy}
          onChange={e => setSortBy(e.target.value)}
          className="ml-auto border border-slate-200 rounded-lg px-3 py-1.5 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-violet-500"
        >
          <option value="score-desc">Score ↓</option>
          <option value="score-asc">Score ↑</option>
          <option value="name-asc">Name A→Z</option>
          <option value="name-desc">Name Z→A</option>
        </select>
      </div>

      {/* Table */}
      {leads.length === 0 || (filtered.length === 0 && !isLoading) ? (
        <EmptyState isLoading={isLoading && leads.length === 0} />
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-slate-400">
          No leads match your filters
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Company / Lead</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Type</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Score</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Stage</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Location</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Tags</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Move to</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map(lead => (
                <tr
                  key={lead.id}
                  onClick={() => onSelectLead(lead)}
                  className={`cursor-pointer transition-colors hover:bg-violet-50 ${
                    selectedLeadId === lead.id ? 'bg-violet-50 ring-1 ring-inset ring-violet-200' : ''
                  }`}
                >
                  <td className="px-4 py-3">
                    <div>
                      <p className="font-semibold text-slate-900">{lead.name}</p>
                      {lead.contact && lead.contact !== 'N/A' && (
                        <p className="text-xs text-slate-400 mt-0.5">{lead.contact}</p>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      lead.type === 'B2B' ? 'bg-blue-100 text-blue-700' : 'bg-pink-100 text-pink-700'
                    }`}>
                      {lead.type}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <ScoreBadge score={lead.score} />
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${STAGE_COLORS[lead.stage] || 'bg-slate-100 text-slate-600'}`}>
                      {lead.stage}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600 text-xs">{lead.location}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {(lead.tags || []).slice(0, 2).map(tag => (
                        <span key={tag} className="text-xs bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-full">
                          {tag}
                        </span>
                      ))}
                      {(lead.tags || []).length > 2 && (
                        <span className="text-xs text-slate-400">+{lead.tags.length - 2}</span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                    <select
                      value={lead.stage}
                      onChange={e => onUpdateStage(lead.id, e.target.value)}
                      className="text-xs border border-slate-200 rounded-lg px-2 py-1 bg-white focus:outline-none focus:ring-1 focus:ring-violet-500"
                    >
                      {['new', 'contacted', 'qualified', 'closed'].map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
