import { analyze } from './mesh'
self.onmessage = (e) => {
  try {
    self.postMessage({ results: e.data.map(analyze) })
  } catch (err) {
    self.postMessage({ error: err.message })
  }
}
