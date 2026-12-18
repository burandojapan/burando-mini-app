import {handleApi} from '../../lib/catalog.mjs';
export function onRequest({request, env}) {
  return handleApi(request, env);
}
