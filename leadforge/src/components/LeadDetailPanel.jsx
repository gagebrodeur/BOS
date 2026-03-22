const STAGES = [
  { id: 'new', label: 'New', color: 'bg-blue-600' },
  { id: 'contacted', label: 'Contacted', color: 'bg-amber-500' },
  { id: 'qualified', label: 'Qualified', color: 'bg-emerald-600' },
  { id: 'closed', label: 'Closed', color: 'bg-purple-600' },
]

function ScoreBar({ label, value }) {
  const barColor = value >= 80
    ? 'bg-emerald-500'
    : value >= 60
      ? 'bg-amber-500'
      : 'bg-red-400'

  return (
    <div className="space-y-1">
      <div className="flex justify-between items-center">
        <span className="text-xs font-medium text-slate-600 capitalize">{label}</span>
        <span className="text-xs font-bold text-slate-700">{value}</span>
      </div>
      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${barColor}`}
          style={{ width: `${value}%` }}
        />
      </div>
    </div>
  )
}

export default function LeadDetailPanel({ lead, onClose, onUpdateStage, onGoToOutreach }) {
  const overallColor = lead.score >= 80
    ? 'text-emerald-600'
    : lead.score >= 60
      ? 'text-amber-600'
      : 'text-red-600'

  const currentStage = STAGES.find(s => s.id === lead.stage)

  return (
    <div className="w-80 bg-white border-l border-slate-200 flex flex-col h-full shrink-0 animate-slide-in">
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-700">Lead Details</h3>
        <button
          onClick={onClose}
          className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors text-lg leading-none"
        >
          ×
        </button>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto">
        {/* Identity */}
        <div className="px-5 py-4 border-b border-slate-100">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
              {lead.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-slate-900 text-base leading-tight">{lead.name}</h2>
              <div className="flex items-center flex-wrap gap-1.5 mt-1">
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                  lead.type === 'B2B' ? 'bg-blue-100 text-blue-700' : 'bg-pink-100 text-pink-700'
                }`}>
                  {lead.type}
                </span>
                {currentStage && (
                  <span className={`text-xs px-2 py-0.5 rounded-full text-white font-medium ${currentStage.color}`}>
                    {currentStage.label}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="mt-3 space-y-1.5">
            {lead.contact && lead.contact !== 'N/A' && (
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <span className="text-slate-400">👤</span>
                <span>{lead.contact}</span>
              </div>
            )}
            {lead.location && (
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <span className="text-slate-400">📍</span>
                <span>{lead.location}</span>
              </div>
            )}
            {lead.email && (
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <span className="text-slate-400">✉</span>
                <span className="truncate">{lead.email}</span>
              </div>
            )}
            {lead.website && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-400">🌐</span>
                <a
                  href={lead.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-violet-600 hover:underline truncate"
                >
                  {lead.website.replace(/^https?:\/\//, '')}
                </a>
              </div>
            )}
          </div>
        </div>

        {/* Score */}
        <div className="px-5 py-4 border-b border-slate-100">
          <div className="flex items-center justify-between mb-4">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Lead Score</p>
            <span className={`text-3xl font-black ${overallColor}`}>{lead.score}</span>
          </div>
          {lead.scoreBreakdown && (
            <div className="space-y-2.5">
              {Object.entries(lead.scoreBreakdown).map(([key, val]) => (
                <ScoreBar key={key} label={key} value={val} />
              ))}
            </div>
          )}
        </div>

        {/* Description */}
        {lead.description && (
          <div className="px-5 py-4 border-b border-slate-100">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">About</p>
            <p className="text-sm text-slate-600 leading-relaxed">{lead.description}</p>
          </div>
        )}

        {/* AI Notes */}
        {lead.notes && (
          <div className="px-5 py-4 border-b border-slate-100">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">AI Qualification Notes</p>
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
              <p className="text-xs text-amber-900 leading-relaxed">{lead.notes}</p>
            </div>
          </div>
        )}

        {/* Tags */}
        {(lead.tags || []).length > 0 && (
          <div className="px-5 py-4 border-b border-slate-100">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-2">Tags</p>
            <div className="flex flex-wrap gap-1.5">
              {lead.tags.map(tag => (
                <span key={tag} className="text-xs bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full">
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Stage Management */}
        <div className="px-5 py-4">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide mb-3">Pipeline Stage</p>
          <div className="grid grid-cols-2 gap-2">
            {STAGES.map(stage => (
              <button
                key={stage.id}
                onClick={() => onUpdateStage(lead.id, stage.id)}
                className={`px-3 py-2 rounded-xl text-xs font-semibold capitalize transition-all ${
                  lead.stage === stage.id
                    ? `${stage.color} text-white shadow-md`
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {lead.stage === stage.id && '✓ '}
                {stage.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="px-5 py-4 border-t border-slate-200 space-y-2">
        <button
          onClick={onGoToOutreach}
          className="w-full bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 text-white font-semibold py-2.5 rounded-xl text-sm transition-all shadow-lg flex items-center justify-center space-x-2"
        >
          <span>✉</span>
          <span>Draft Outreach</span>
        </button>
        <button
          onClick={onClose}
          className="w-full bg-slate-100 hover:bg-slate-200 text-slate-600 font-medium py-2 rounded-xl text-sm transition-colors"
        >
          Close
        </button>
      </div>
    </div>
  )
}
