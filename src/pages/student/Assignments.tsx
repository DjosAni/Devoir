import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, query, where, getDocs, Timestamp } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../contexts/AuthContext';
import { handleFirestoreError, OperationType } from '../../lib/utils';
import { Button } from '../../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table';
import { Badge } from '../../components/ui/badge';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Upload, CheckCircle, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';

interface Assignment {
  id: string;
  title: string;
  description: string;
  dueDate: Timestamp;
  fileUrl?: string;
  fileName?: string;
}

interface Submission {
  id: string;
  assignmentId: string;
  grade?: number;
  submittedAt: Timestamp;
}

export const StudentAssignments: React.FC = () => {
  const { profile } = useAuth();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Record<string, Submission>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;

    const fetchSubmissions = async () => {
      try {
        const q = query(collection(db, 'submissions'), where('studentId', '==', profile.uid));
        const snap = await getDocs(q);
        const subMap: Record<string, Submission> = {};
        snap.forEach(doc => {
          const data = doc.data() as Submission;
          subMap[data.assignmentId] = { id: doc.id, ...data };
        });
        setSubmissions(subMap);
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'submissions');
      }
    };

    fetchSubmissions();

    const unsubscribe = onSnapshot(
      collection(db, 'assignments'),
      (snapshot) => {
        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Assignment[];
        data.sort((a, b) => a.dueDate.toMillis() - b.dueDate.toMillis());
        setAssignments(data);
        setLoading(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'assignments');
      }
    );

    return () => unsubscribe();
  }, [profile]);

  if (loading) return <div>Chargement...</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Mes Devoirs</h1>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Titre</TableHead>
                <TableHead>Fichier</TableHead>
                <TableHead>Date limite</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {assignments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-gray-500">
                    Aucun devoir disponible.
                  </TableCell>
                </TableRow>
              ) : (
                assignments.map((assignment) => {
                  const submission = submissions[assignment.id];
                  const isPastDue = assignment.dueDate.toMillis() < Date.now();

                  return (
                    <TableRow key={assignment.id}>
                      <TableCell className="font-medium">
                        <div>{assignment.title}</div>
                        <div className="text-xs text-gray-500 max-w-xs truncate">{assignment.description}</div>
                      </TableCell>
                      <TableCell>
                        {assignment.fileName ? (
                          <a href={assignment.fileUrl} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline truncate max-w-[150px] inline-block">
                            {assignment.fileName}
                          </a>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className={isPastDue && !submission ? 'text-red-600 font-medium' : ''}>
                          {format(assignment.dueDate.toDate(), 'PPp', { locale: fr })}
                        </span>
                      </TableCell>
                      <TableCell>
                        {submission ? (
                          submission.grade !== undefined ? (
                            <Badge variant="success"><CheckCircle className="w-3 h-3 mr-1"/> Noté</Badge>
                          ) : (
                            <Badge variant="secondary"><Clock className="w-3 h-3 mr-1"/> Soumis</Badge>
                          )
                        ) : isPastDue ? (
                          <Badge variant="destructive">En retard</Badge>
                        ) : (
                          <Badge variant="outline">À faire</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {submission ? (
                          <Button variant="outline" size="sm" asChild>
                            <Link to={`/student/submissions`}>
                              Voir la soumission
                            </Link>
                          </Button>
                        ) : (
                          <Button size="sm" variant={isPastDue ? "secondary" : "default"} asChild>
                            <Link to={`/student/assignments/${assignment.id}/submit`}>
                              <Upload className="w-4 h-4 mr-2"/> Soumettre {isPastDue && "(en retard)"}
                            </Link>
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};
