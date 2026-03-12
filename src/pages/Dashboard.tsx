import React, { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { collection, query, where, getDocs, orderBy, limit } from 'firebase/firestore';
import { db } from '../firebase';
import { handleFirestoreError, OperationType } from '../lib/utils';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { BookOpen, CheckCircle, Clock, Plus } from 'lucide-react';
import { Button } from '../components/ui/button';

export const Dashboard: React.FC = () => {
  const { profile } = useAuth();
  const [stats, setStats] = useState({
    totalAssignments: 0,
    totalSubmissions: 0,
    pendingGrades: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      if (!profile) return;
      try {
        if (profile.role === 'admin') {
          const assignmentsSnap = await getDocs(collection(db, 'assignments'));
          const submissionsSnap = await getDocs(collection(db, 'submissions'));
          
          let pending = 0;
          submissionsSnap.forEach(doc => {
            if (doc.data().grade === undefined) pending++;
          });

          setStats({
            totalAssignments: assignmentsSnap.size,
            totalSubmissions: submissionsSnap.size,
            pendingGrades: pending,
          });
        } else {
          const assignmentsSnap = await getDocs(collection(db, 'assignments'));
          const submissionsQuery = query(collection(db, 'submissions'), where('studentId', '==', profile.uid));
          const submissionsSnap = await getDocs(submissionsQuery);

          let graded = 0;
          submissionsSnap.forEach(doc => {
            if (doc.data().grade !== undefined) graded++;
          });

          setStats({
            totalAssignments: assignmentsSnap.size,
            totalSubmissions: submissionsSnap.size,
            pendingGrades: graded, // For student, pendingGrades means graded submissions
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, 'dashboard_stats');
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, [profile]);

  if (loading) {
    return <div className="p-8 text-center text-gray-500">Chargement des statistiques...</div>;
  }

  const isAdmin = profile?.role === 'admin';

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Tableau de bord</h1>
          <p className="text-gray-600">Bienvenue, {profile?.displayName}.</p>
        </div>
        {isAdmin && (
          <Link to="/admin/assignments">
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              Nouveau Devoir
            </Button>
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">
              {isAdmin ? 'Total Devoirs' : 'Devoirs Disponibles'}
            </CardTitle>
            <BookOpen className="h-4 w-4 text-indigo-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalAssignments}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">
              {isAdmin ? 'Total Soumissions' : 'Mes Soumissions'}
            </CardTitle>
            <CheckCircle className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalSubmissions}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">
              {isAdmin ? 'À Noter' : 'Devoirs Notés'}
            </CardTitle>
            <Clock className="h-4 w-4 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.pendingGrades}</div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
