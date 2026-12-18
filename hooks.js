const endpoint = '/usage-prism'
async function api(query, body, signal) {
  const r = await fetch(endpoint + query, {
    signal,
    cache: 'no-store',
    ...(body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Usage-Prism': '1' },
          body: JSON.stringify(body),
        }
      : {}),
  })
  const value = await r.json()
  if (!r.ok) throw Error(value.error || 'failed')
  return value
}

// The badge and dashboard share one status loop. Never fetch full reports on a progress tick.
export function statusStore(load = api) {
  const listeners = new Set()
  let current = {},
    controller,
    timer
  const snapshot = () => current
  function stop() {
    clearTimeout(timer)
    controller?.abort()
  }
  async function poll() {
    stop()
    if (!listeners.size) return
    const c = (controller = new AbortController())
    try {
      const status = await load('?action=status', null, c.signal)
      if (c.signal.aborted) return
      const revision = status.busy ? current.revision : status.revision
      current = { ...status, revision }
    } catch {
      if (c.signal.aborted) return
      current = { ...current, offline: true }
    }
    for (const listener of listeners) listener()
    if (!c.signal.aborted)
      timer = setTimeout(
        poll,
        current.offline ? 6000 : current.busy || current.community?.busy ? 2200 : 20000,
      )
  }
  function subscribe(listener) {
    listeners.add(listener)
    if (listeners.size === 1) void poll()
    return () => {
      listeners.delete(listener)
      if (!listeners.size) stop()
    }
  }
  return { subscribe, snapshot, poll }
}

export function createHooks(React) {
  const { useEffect, useState, useSyncExternalStore } = React
  const store = statusStore()
  const useStatus = () => useSyncExternalStore(store.subscribe, store.snapshot)
  function useReport(query, refresh, { view } = {}) {
    const [state, set] = useState({})
    useEffect(() => {
      if (!query) return
      const c = new AbortController()
      let timer
      async function load() {
        try {
          const data = await api(query, null, c.signal)
          if (!c.signal.aborted) set({ query, data, view })
        } catch (e) {
          if (c.signal.aborted) return
          set((prev) => ({ ...(prev.query === query ? prev : {}), query, error: e.message }))
          timer = setTimeout(load, 6000)
        }
      }
      load()
      return () => {
        c.abort()
        clearTimeout(timer)
      }
    }, [query, refresh])
    if (!query) return {}
    if (state.query === query) return state
    return view && state.data && state.view?.view === view.view
      ? { ...state, pending: true, error: null }
      : {}
  }
  return { api, useReport, useStatus, poll: store.poll }
}
