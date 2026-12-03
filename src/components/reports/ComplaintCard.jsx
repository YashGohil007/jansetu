import { ArrowUpRight, MapPin } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import ComplaintStatus from './ComplaintStatus'

function ComplaintCard({ complaint }) {
  const [confirmations, setConfirmations] = useState(Number(complaint.confirmations || 0))
  const [confirming, setConfirming] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState('')

  async function confirmIssue() {
    if (confirming || confirmed) return
    setConfirming(true)
    setError('')
    try {
      const response = await fetch(`/api/reports/${encodeURIComponent(complaint.id)}/confirm`, { method: 'POST' })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error || 'Could not confirm this issue.')
      setConfirmations(Number(payload.confirmations || 0))
      setConfirmed(true)
    } catch (confirmError) { setError(confirmError.message) }
    finally { setConfirming(false) }
  }

  return <article className="report-card-item">
    <Link className="report-card-main" to={`/complaint/${complaint.id}`}>
      <div className="report-card-placeholder" aria-hidden="true"><span>{String(complaint.category || 'CI').slice(0, 2).toUpperCase()}</span></div>
      <div className="report-card-content"><div className="report-card-meta"><span>{complaint.category}</span><b className={`report-priority priority-${String(complaint.priority || 'Medium').toLowerCase()}`}>{complaint.priority || 'Medium'} priority</b></div><h2>{complaint.title}</h2><p>{complaint.description}</p><div className="report-card-location"><MapPin size={14} /> {complaint.location}{complaint.city ? `, ${complaint.city}` : ''}</div><div className="report-card-footer"><span>{complaint.createdAt ? new Date(complaint.createdAt).toLocaleDateString('en-IN') : 'Date unavailable'}</span><span className={`report-status status-${String(complaint.status || 'Pending').toLowerCase().replace(' ', '-')}`}>{complaint.status || 'Pending'}</span></div></div>
    </Link>
    <div className="report-card-confirm"><button type="button" className={confirmed ? 'is-confirmed' : ''} onClick={confirmIssue} disabled={confirming || confirmed}>{confirmed ? 'Issue confirmed' : confirming ? 'Confirming...' : 'Confirm This Issue'}</button><span>{confirmations} citizens confirmed</span><Link to={`/complaint/${complaint.id}`} aria-label={`View ${complaint.title}`}>View Complaint <ArrowUpRight size={14} /></Link>{error && <small role="alert">{error}</small>}</div>
    <ComplaintStatus status={complaint.status || 'Pending'} />
  </article>
}

export default ComplaintCard
