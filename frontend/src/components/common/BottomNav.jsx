import React from 'react';
import { NavLink } from 'react-router-dom';
import { Home, Calendar, BarChart2, Users, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const BottomNav = () => {
  const { isPatient, isCaregiver } = useAuth();

  const navItems = [
    {
      name: 'Home',
      path: isPatient ? '/dashboard' : '/caregiver-dashboard',
      icon: Home
    },
    {
      name: 'Schedule',
      path: '/today',
      icon: Calendar
    },
    {
      name: 'Reports',
      path: '/history',
      icon: BarChart2
    },
    {
      name: isCaregiver ? 'Patients' : 'Caregivers',
      path: '/caregivers',
      icon: Users
    },
    {
      name: 'Profile',
      path: '/profile',
      icon: User
    }
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md border-t border-slate-200/80 shadow-lg shadow-slate-900/5 safe-area-pb">
      <div className="max-w-md sm:max-w-xl md:max-w-2xl mx-auto px-4 h-16 flex items-center justify-around">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.name}
              to={item.path}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center flex-1 py-1 transition-all group ${
                  isActive
                    ? 'text-[#2563EB] font-bold'
                    : 'text-slate-400 hover:text-slate-600 font-medium'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div
                    className={`p-1 rounded-xl transition-all ${
                      isActive ? 'bg-blue-50 text-[#2563EB]' : 'text-slate-400 group-hover:text-slate-600'
                    }`}
                  >
                    <Icon className="w-5 h-5" strokeWidth={isActive ? 2.5 : 2} />
                  </div>
                  <span className={`text-[10px] tracking-tight mt-0.5 ${isActive ? 'font-bold' : ''}`}>
                    {item.name}
                  </span>
                </>
              )}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};

