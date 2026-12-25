'use client';
export default function Oops({ reset }: { reset: () => void }) { return <div className="app narrow"><h1>The records did not load</h1><p>The database may be waking up. Try again in a moment.</p><p className="btns"><button className="btn" onClick={reset}>Try again</button></p></div>; }
