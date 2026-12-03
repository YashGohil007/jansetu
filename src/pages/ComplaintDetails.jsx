import { ArrowLeft, CalendarDays, MapPin } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Navbar } from '../App'
import Footer from '../components/Footer'
import ComplaintStatus from '../components/reports/ComplaintStatus'
import ComplaintMap from '../components/reports/ComplaintMap'

function ComplaintDetails() {
  const { id } = useParams()
  const [complaint, setComplaint] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [confirmations, setConfirmations] = useState(0)
  const [confirmed, setConfirmed] = useState(false)
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    let active = true
    fetch('/api/reports')
      .then((response) => {
        if (!response.ok) throw new Error('Unable to load complaint details.')
        return response.json()
      })
      .then((reports) => {
        if (!active) return
        const found = Array.isArray(reports) ? reports.find((item) => String(item.id) === String(id) || String(item.mongoId) === String(id)) : null
        setComplaint(found || null)
        setConfirmations(Number(found?.confirmations || 0))
        if (!found) setError('This complaint could not be found.')
      })
      .catch((fetchError) => { if (active) setError(fetchError.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id])

  async function confirmIssue() {
    if (!complaint || confirming || confirmed) return
    setConfirming(true)
    try {
      const response = await fetch(`/api/reports/${encodeURIComponent(complaint.id)}/confirm`, { method: 'POST' })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error || 'Unable to confirm this report.')
      setConfirmations(Number(payload.confirmations || 0))
      setConfirmed(true)
    } catch (confirmError) { setError(confirmError.message) }
    finally { setConfirming(false) }
  }

  const coordinates = complaint?.coordinates || [complaint?.latitude, complaint?.longitude]
  const hasCoordinates = Array.isArray(coordinates) && coordinates.length === 2 && coordinates.every((value) => Number.isFinite(Number(value)))
  const createdAt = complaint?.createdAt ? new Date(complaint.createdAt).toLocaleDateString('en-IN') : 'Date unavailable'

  return <div className="complaint-details-page"><Navbar /><main>
    <header className="details-hero"><Link className="complaint-back-link" to="/explore-reports"><ArrowLeft size={15} /> Back to Explore Reports</Link><span className="complaint-kicker">Complaint record / {id}</span>
      {loading ? <h1>Loading complaint...</h1> : complaint ? <><h1>{complaint.title}</h1><p>{complaint.description}</p></> : <><h1>Complaint unavailable</h1><p>{error || 'No complaint matched this reference.'}</p></>}
    </header>
    {complaint && <section className="details-shell"><div className="details-main">
      <div className="details-image-placeholder">{complaint.imageUrl ? <img src={complaint.imageUrl} alt="Complaint evidence" /> : <><span>{String(complaint.category || 'CI').slice(0, 2).toUpperCase()}</span><small>No evidence image uploaded</small></>}</div>
      <div className="details-copy"><span className="details-category">{complaint.category}</span><h2>Complaint details</h2><p>{complaint.description}</p><div className="details-facts"><span><MapPin size={15} /> {complaint.location || 'Location unavailable'}</span><span><CalendarDays size={15} /> Reported {createdAt}</span></div></div>
    </div><aside className="details-sidebar"><div><span>Priority</span><strong className={`report-priority priority-${String(complaint.priority || 'Medium').toLowerCase()}`}>{complaint.priority || 'Medium'}</strong></div><div><span>Current status</span><strong className={`report-status status-${String(complaint.status || 'Pending').toLowerCase().replace(' ', '-')}`}>{complaint.status || 'Pending'}</strong></div><div><span>Complaint reference</span><strong>{complaint.id}</strong></div><div><span>Citizen confirmations</span><strong>{confirmations}</strong></div><button className="complaint-primary-button" type="button" onClick={confirmIssue} disabled={confirming || confirmed}>{confirmed ? 'Issue confirmed' : confirming ? 'Confirming...' : 'Confirm This Issue'}</button>{error && <p role="alert">{error}</p>}</aside>
    <section className="details-status"><span className="complaint-label">Progress</span><h2>Status timeline</h2><ComplaintStatus status={complaint.status || 'Pending'} /></section>
    <section className="details-location"><span className="complaint-label">Location</span><h2>Reported area</h2>{hasCoordinates ? <ComplaintMap city={complaint.city || 'Mumbai'} complaints={[complaint]} /> : <p>Map coordinates were not recorded for this complaint.</p>}<div className="details-location-card"><MapPin size={17} /><strong>{complaint.location || 'Location unavailable'}</strong>{hasCoordinates && <span>Coordinates: {Number(coordinates[0]).toFixed(6)}, {Number(coordinates[1]).toFixed(6)}</span>}</div></section>
    </section>}
    {!loading && !complaint && <section className="details-shell"><p role="alert">{error}</p><Link to="/explore-reports">Return to reports</Link></section>}
  </main><Footer /></div>
}

export default ComplaintDetails
