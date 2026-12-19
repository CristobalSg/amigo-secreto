import { handle, remote } from '../server/http.mjs'
const service = remote(process.env)
export default function game(req, res) {
  return handle(req, res, service)
}
