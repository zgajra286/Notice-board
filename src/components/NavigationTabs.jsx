import React from 'react';
import { UserCheck, Megaphone, Users, Database } from 'lucide-react';

export default function NavigationTabs({ activeTab, setActiveTab }) {
  const tabs = [
    { id: 'teacher', label: '1. Teacher: Post Notice', icon: Megaphone },
    { id: 'guardian', label: '2. Guardian View', icon: UserCheck },
    { id: 'roster', label: '3. Class Roster', icon: Users },
  ];

  return (
    <div className="tabs-nav">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            <Icon size={14} />
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
