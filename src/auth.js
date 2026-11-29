
const DEMO_AUTH_KEY = 'jansetu-demo-auth';

// Store the complete user information
export function setDemoAuth(user) {
  sessionStorage.setItem(
    DEMO_AUTH_KEY,
    JSON.stringify(user)
  )
}

// Retrieve the logged-in user
export function getDemoUser() {
  const storedUser = sessionStorage.getItem(DEMO_AUTH_KEY)

  if (!storedUser) return null

  try {
    return JSON.parse(storedUser)
  } catch {
    return null
  }
}

// Check whether a user is logged in
export function isDemoAuthenticated() {
  return Boolean(getDemoUser())
}

// Log out the user
export function clearDemoAuth() {
  sessionStorage.removeItem(DEMO_AUTH_KEY)
}
