import { handleReportRequest } from './handler.ts'

Deno.serve((request) => handleReportRequest(request, (name) => Deno.env.get(name)))
