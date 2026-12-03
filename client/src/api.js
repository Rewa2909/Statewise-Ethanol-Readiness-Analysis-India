import { useEffect, useState } from 'react';
async function responseData(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}
export const get = path => fetch(path, { credentials: 'same-origin' }).then(responseData);
export const post = (path, body) => fetch(path, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then(responseData);
export function useApi(path) {
  const [data, setData] = useState(), [error, setError] = useState();
  useEffect(() => {
    let active = true;
    setData(); setError();
    if (!path) return () => { active = false; };
    get(path).then(result => { if (active) setData(result); }).catch(reason => { if (active) setError(reason.message); });
    return () => { active = false; };
  }, [path]);
  return { d: data, e: error };
}
