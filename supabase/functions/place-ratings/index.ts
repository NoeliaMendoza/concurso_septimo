import { handlePlacesRequest } from './handler.ts'

Deno.serve((request) => handlePlacesRequest(request, (name) => Deno.env.get(name)))
