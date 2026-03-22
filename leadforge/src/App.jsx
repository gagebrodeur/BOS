import { useState, useCallback } from 'react'
import Sidebar from './components/Sidebar'
import LeadsView from './components/LeadsView'
import PipelineBoard from './components/PipelineBoard'
import OutreachPanel from './components/OutreachPanel'
import LeadDetailPanel from './components/LeadDetailPanel'

export default function App() {
  const [leads, setLeads] = useState([])
  const [selectedLead, setSelectedLead] = useState(null)
  const [activeTab, setActiveTab] = useState('leads')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const [lastQuery, setLastQuery] = useState('')

  const findLeads = useCallback(async (query) => {
    setIsLoading(true)
    setError(null)
    setLastQuery(query)

    try {
      const res = await fetch('/api/leads/find', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query })
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || `Server error ${res.status}`)
      }

      if (data.leads?.length) {
        setLeads(prev => {
          const existingIds = new Set(prev.map(l => l.id))
          const newLeads = data.leads.filter(l => !existingIds.has(l.id))
          return [...prev, ...newLeads]
        })
        setActiveTab('leads')
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const updateLeadStage = useCallback((leadId, newStage) => {
    setLeads(prev => prev.map(l => l.id === leadId ? { ...l, stage: newStage } : l))
    setSelectedLead(prev => prev?.id === leadId ? { ...prev, stage: newStage } : prev)
  }, [])

  const clearLeads = useCallback(() => {
    setLeads([])
    setSelectedLead(null)
  }, [])

  const handleSelectLead = useCallback((lead) => {
    setSelectedLead(lead)
  }, [])

  const TABS = [
    { id: 'leads', label: 'Leads', icon: '📋' },
    { id: 'pipeline', label: 'Pipeline', icon: '📌' },
    { id: 'outreach', label: 'Outreach', icon: '✉' },
  ]

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      {/* Sidebar */}
      <Sidebar
        onFindLeads={findLeads}
        isLoading={isLoading}
        leadsCount={leads.length}
        onClearLeads={clearLeads}
        lastQuery={lastQuery}
      />

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Top Nav */}
        <header className="bg-white border-b border-slate-200 px-6 h-14 flex items-center justify-between shrink-0">
          <nav className="flex items-center space-x-1">
            {TABS.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'bg-violet-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
                {tab.id === 'leads' && leads.length > 0 && (
                  <span className={`text-xs px-1.5 py-0.5 rounded-full ${
                    activeTab === tab.id ? 'bg-white/20' : 'bg-violet-100 text-violet-700'
                  }`}>
                    {leads.length}
                  </span>
                )}
              </button>
            ))}
          </nav>

          <div className="flex items-center space-x-3">
            {error && (
              <div className="flex items-center space-x-2 bg-red-50 border border-red-200 rounded-lg px-3 py-1.5">
                <span className="text-red-500 text-xs">⚠</span>
                <span className="text-xs text-red-700 max-w-xs truncate">{error}</span>
                <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600 text-xs ml-1">×</button>
              </div>
            )}
            {isLoading && (
              <div className="flex items-center space-x-2 text-violet-600">
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                </svg>
                <span className="text-sm text-slate-500">Searching web & scoring leads...</span>
              </div>
            )}
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-auto">
          {activeTab === 'leads' && (
            <LeadsView
              leads={leads}
              onSelectLead={handleSelectLead}
              onUpdateStage={updateLeadStage}
              isLoading={isLoading}
              selectedLeadId={selectedLead?.id}
            />
          )}
          {activeTab === 'pipeline' && (
            <PipelineBoard
              leads={leads}
              onSelectLead={handleSelectLead}
              onUpdateStage={updateLeadStage}
              selectedLeadId={selectedLead?.id}
            />
          )}
          {activeTab === 'outreach' && (
            <OutreachPanel leads={leads} />
          )}
        </main>
      </div>

      {/* Lead Detail Panel */}
      {selectedLead && (
        <LeadDetailPanel
          lead={selectedLead}
          onClose={() => setSelectedLead(null)}
          onUpdateStage={updateLeadStage}
          onGoToOutreach={() => setActiveTab('outreach')}
        />
      )}
    </div>
  )
}
