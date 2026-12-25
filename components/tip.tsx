import type { ReactNode } from 'react';
/** Opens on hover, keyboard focus or a tap. No script needed. */
export const Tip = ({ id, label, children }: { id: string; label: string; children: ReactNode }) => <><button type="button" className="tip" aria-describedby={id}>{label}</button><span role="tooltip" id={id} className="card-tip">{children}</span></>;
