import { useEffect, useState } from 'react';
import { formatMinutes } from '../utils/format.js';

/** How long an incident has lasted. Keeps counting while it is open. */
export function Elapsed({ from, to }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (to) return undefined;
    const id = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(id);
  }, [to]);

  const end = to ? new Date(to).getTime() : now;
  return <span className="num">{formatMinutes((end - new Date(from).getTime()) / 60000)}</span>;
}
