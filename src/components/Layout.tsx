import React from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { logout } from '../firebase';
import { BookOpen, FileText, LogOut, User, LayoutDashboard, RefreshCcw } from 'lucide-react';

export const Layout: React.FC = () => {
  const { profile, roleOverride, setRoleOverride } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isAdmin = profile?.role === 'admin';
  const isRealAdmin = profile?.email === 'anicetdjossou3@gmail.com' || (!roleOverride && profile?.role === 'admin');

  const navItems = isAdmin
    ? [
        { name: 'Tableau de bord', path: '/', icon: LayoutDashboard },
        { name: 'Devoirs', path: '/admin/assignments', icon: BookOpen },
        { name: 'Soumissions', path: '/admin/submissions', icon: FileText },
      ]
    : [
        { name: 'Tableau de bord', path: '/', icon: LayoutDashboard },
        { name: 'Mes Devoirs', path: '/student/assignments', icon: BookOpen },
        { name: 'Mes Soumissions', path: '/student/submissions', icon: FileText },
      ];

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <nav className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex">
              <div className="flex-shrink-0 flex items-center">
                <BookOpen className="h-8 w-8 text-indigo-600" />
                <span className="ml-2 text-xl font-bold text-gray-900">EduDevoirs</span>
              </div>
              <div className="flex sm:ml-6 space-x-2 sm:space-x-8 overflow-x-auto">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path));
                  return (
                    <Link
                      key={item.name}
                      to={item.path}
                      className={`${
                        isActive
                          ? 'border-indigo-500 text-gray-900'
                          : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700'
                      } inline-flex items-center px-1 pt-1 border-b-2 text-xs sm:text-sm font-medium whitespace-nowrap`}
                    >
                      <Icon className="mr-1 sm:mr-2 h-4 w-4" />
                      <span className="hidden sm:inline">{item.name}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
            <div className="flex items-center sm:ml-6">
              <div className="flex items-center space-x-2 sm:space-x-4">
                {isRealAdmin && (
                  <button
                    onClick={() => setRoleOverride(isAdmin ? 'student' : 'admin')}
                    className="inline-flex items-center px-2 py-1 sm:px-3 sm:py-1.5 border border-indigo-200 text-xs font-medium rounded-full text-indigo-700 bg-indigo-50 hover:bg-indigo-100 transition"
                    title="Changer de vue pour tester"
                  >
                    <RefreshCcw className="h-3 w-3 sm:mr-1.5" />
                    <span className="hidden sm:inline">Vue {isAdmin ? 'Admin' : 'Étudiant'}</span>
                  </button>
                )}
                <div className="hidden sm:flex items-center text-sm text-gray-700">
                  <User className="h-4 w-4 mr-2" />
                  {profile?.displayName} ({isAdmin ? 'Admin' : 'Étudiant'})
                </div>
                <button
                  onClick={handleLogout}
                  className="inline-flex items-center px-2 py-1 sm:px-3 sm:py-2 border border-transparent text-xs sm:text-sm font-medium rounded-md text-gray-500 bg-white hover:text-gray-700 focus:outline-none transition"
                  title="Déconnexion"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </nav>

      <main className="flex-1 max-w-7xl w-full mx-auto py-6 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
};
