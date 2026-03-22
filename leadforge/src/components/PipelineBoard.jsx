const STAGES = [
  { id: 'new', label: 'New', icon: '✨', headerBg: 'bg-blue-600', colBg: 'bg-blue-50', border: 'border-blue-200' },
  { id: 'contacted', label: 'Contacted', icon: '📤', headerBg: 'bg-amber-500', colBg: 'bg-amber-50', border: 'border-amber-200' },
  { id: 'qualified', label: 'Qualified', icon: '⭐', headerBg: 'bg-emerald-600', colBg: 'bg-emerald-50', border: 'border-emerald-200' },
  { id: 'closed', label: 'Closed', icon: '🏆', headerBg: 'bg-purple-600', colBg: 'bg-purple-50', border: 'border-purple-200' },
]

function ScoreBar({ score }) {
  const color = score >= 80 ? 'bg-emerald-500' : score >= 60 ? 'bg-amber-500' : 'bg-red-400'
  return (
    <div className="flex items-center space-x-1.5 mt-1.5">
      <div className="flex-1 h-1 bg-white rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${score}%` }} />
      </div>
      <span className="text-xs font-semibold text-slate-600">{score}</span>
    </div>
  )
}

function LeadCard({ lead, onSelectLead, onUpdateStage, stageIds }) {
  const otherStages = stageIds.filter(s => s !== lead.stage)

  return (
    <div
      onClick={() => onSelectLead(lead)}
      className="bg-white rounded-xl p-3 border border-slate-200 shadow-sm cursor-pointer hover:shadow-md hover:border-slate-300 transition-all group"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="font-semibold text-slate-900 text-sm leading-tight truncate">{lead.name}</h4>
          <p className="text-xs text-slate-400 mt-0.5">{lead.location}</p>
        </div>
        <span className={`shrink-0 text-xs px-1.5 py-0.5 rounded-full font-medium ${
          lead.type === 'B2B' ? 'bg-blue-100 text-blue-700' : 'bg-pink-100 text-pink-700'
        }`}>
          {lead.type}
        </span>
      </div>

      <p className="text-xs text-slate-500 mt-2 line-clamp-2 leading-relaxed">{lead.description}</p>

      <ScoreBar score={lead.score} />

      {/* Tags */}
      {(lead.tags || []).length > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {lead.tags.slice(0, 2).map(tag => (
            <span key={tag} className="text-xs bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-full">
              {tag}
            </span>
          ))}
        </div>
      )}

      {/* Move buttons */}
      <div
        className="mt-2.5 flex flex-wrap gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
        onClick={e => e.stopPropagation()}
      >
        {otherStages.map(s => (
          <button
            key={s}
            onClick={() => onUpdateStage(lead.id, s)}
            className="text-xs bg-slate-100 hover:bg-violet-100 hover:text-violet-700 text-slate-500 px-2 py-0.5 rounded-lg capitalize transition-colors"
          >
            → {s}
          </button>
        ))}
      </div>
    </div>
  )
}

export default function PipelineBoard({ leads, onSelectLead, onUpdateStage, selectedLeadId }) {
  const stageIds = STAGES.map(s => s.id)

  const byStage = STAGES.reduce((acc, stage) => {
    acc[stage.id] = leads.filter(l => l.stage === stage.id)
    return acc
  }, {})

  const totalValue = leads.reduce((sum, l) => sum + l.score, 0)

  return (
    <div className="h-full flex flex-col p-6 gap-4">
      {/* Summary bar */}
      {leads.length > 0 && (
        <div className="flex items-center gap-4 text-sm text-slate-500">
          <span className="font-medium text-slate-700">{leads.length} total leads</span>
          <span>·</span>
          <span>Avg score: <strong className="text-violet-700">{Math.round(totalValue / leads.length)}</strong></span>
          {STAGES.map(s => byStage[s.id].length > 0 && (
            <span key={s.id}>
              {s.icon} {s.label}: <strong>{byStage[s.id].length}</strong>
            </span>
          ))}
        </div>
      )}

      {/* Kanban Columns */}
      <div className="flex-1 grid grid-cols-4 gap-4 min-h-0">
        {STAGES.map(stage => {
          const stageLeads = byStage[stage.id]
          const avgScore = stageLeads.length
            ? Math.round(stageLeads.reduce((s, l) => s + l.score, 0) / stageLeads.length)
            : 0

          return (
            <div key={stage.id} className="flex flex-col min-h-0">
              {/* Column Header */}
              <div className={`${stage.headerBg} text-white rounded-t-xl px-4 py-3 shrink-0`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-1.5">
                    <span>{stage.icon}</span>
                    <h3 className="font-semibold text-sm">{stage.label}</h3>
                  </div>
                  <span className="bg-white/20 text-xs px-2 py-0.5 rounded-full font-medium">
                    {stageLeads.length}
                  </span>
                </div>
                {stageLeads.length > 0 && (
                  <p className="text-xs text-white/70 mt-0.5">Avg score: {avgScore}</p>
                )}
              </div>

              {/* Cards */}
              <div className={`flex-1 overflow-y-auto rounded-b-xl ${stage.colBg} border-x border-b ${stage.border} p-3 space-y-2.5`}>
                {stageLeads.map(lead => (
                  <LeadCard
                    key={lead.id}
                    lead={lead}
                    onSelectLead={onSelectLead}
                    onUpdateStage={onUpdateStage}
                    stageIds={stageIds}
                  />
                ))}
                {stageLeads.length === 0 && (
                  <div className="text-center py-8 text-slate-400">
                    <p className="text-sm">No leads</p>
                    {stage.id === 'new' && leads.length === 0 && (
                      <p className="text-xs mt-1">Use the sidebar to find leads</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
