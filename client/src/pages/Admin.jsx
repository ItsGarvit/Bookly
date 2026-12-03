import { useState } from 'react';
import Schedule from '../components/admin/Schedule.jsx';
import ServicesAdmin from '../components/admin/ServicesAdmin.jsx';
import HoursAdmin from '../components/admin/HoursAdmin.jsx';

const TABS = { Schedule, Services: ServicesAdmin, 'Opening hours': HoursAdmin };

export default function Admin() {
  const [tab, setTab] = useState('Schedule');
  const Tab = TABS[tab];
  return (
    <>
      <h2>Admin</h2>
      <div className="tabs">
        {Object.keys(TABS).map((t) => (
          <button key={t} className={t === tab ? 'active' : ''} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>
      <Tab />
    </>
  );
}
