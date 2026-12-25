'use client';
export const Print = ({ label }: { label: string }) => <button className="btn" onClick={() => print()}>{label}</button>;
