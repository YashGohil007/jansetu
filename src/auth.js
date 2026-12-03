const AUTH_KEY = 'jansetu-auth-session'

export function setDemoAuth(user) {
  sessionStorage.setItem(AUTH_KEY, JSON.stringify(user || { role: 'citizen' }))
}

export function clearDemoAuth() {
  sessionStorage.removeItem(AUTH_KEY)
}

export function getDemoUser() {
  try { return JSON.parse(sessionStorage.getItem(AUTH_KEY) || 'null') }
  catch { return null }
}

export function isDemoAuthenticated() {
  return Boolean(getDemoUser())
}
