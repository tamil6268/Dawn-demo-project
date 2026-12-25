// The person behind this project. The "Who built this" section appears on the home page once a name is filled in.
// Everything here is public, so add only what you want strangers to see. Client work is private: describe the type of work, never the client or project name.
export const me: { name: string; role: string; about: string; work: { title: string; what: string; href?: string }[]; links: { label: string; href: string }[] } = {
  name: 'Tamilarasan S',
  role: 'Full stack developer in Tamil Nadu, India. I built Firstlight.',
  about: 'For more than three years I have built and run business systems with React, Node.js and MongoDB, from the first API to the live server. My degree is in petrochemical engineering.',
  work: [
    { title: 'Fire and safety equipment', what: 'Work orders, reports and settings for a manufacturing company, on the web and on Android. Closest to the bench and the checks here.' },
    { title: 'Human resources', what: 'Staff, attendance, assets and leave, with access by role and live notifications.' },
    { title: 'Sales', what: 'Clients, vendors and sales progress in one place, with AI that reads documents.' },
    { title: 'Tracking tools', what: 'Work orders, assets, attendance and daily activity, followed with live updates and reports.' },
  ],
  links: [
    { label: 'GitHub', href: 'https://github.com/tamil6268' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/tamilarasan-s-84aa56386/' },
  ],
};
