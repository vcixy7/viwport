import { contacts } from './contacts'
self.onmessage = ({ data }) => {
  try {
    self.postMessage({ results: contacts(data.meshes, data.rules) })
  } catch (error) {
    self.postMessage({ error: error.message })
  }
}
