import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, query, where, getDocs, Timestamp } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../contexts/AuthContext';
import { handleFirestoreError, OperationType } from '../../lib/utils';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/ui/card';
import { Badge } from '../../components/ui/badge';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { FileText, Download, MessageSquare } from 'lucide-react';

interface Submission {
  id: string;
  assignmentId: string;
  fileUrl?: string;
  fileName?: string;
  textContent?: string;
  submittedAt: Timestamp;
  grade?: number;
  feedback?: string;
  gradedAt?: Timestamp;
}

export const StudentSubmissions: React.FC = () => {
  const { profile } = useAuth();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [assignments, setAssignments] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;

    const fetchAssignments = async () => {
      try {
        const snap = await getDocs(collection(db, 'assignments'));
        const map: Record<string, any> = {};
        snap.forEach(doc => {
          map[doc.id] = doc.data();
        });
        setAssignments(map);
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'assignments');
      }
    };

    fetchAssignments();

    const q = query(collection(db, 'submissions'), where('studentId', '==', profile.uid));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Submission[];
        data.sort((a, b) => b.submittedAt.toMillis() - a.submittedAt.toMillis());
        setSubmissions(data);
        setLoading(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'submissions');
      }
    );

    return () => unsubscribe();
  }, [profile]);

  if (loading) return <div>Chargement...</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Mes Soumissions</h1>

      {submissions.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-gray-500">
            Vous n'avez soumis aucun devoir pour le moment.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {submissions.map((submission) => {
            const assignment = assignments[submission.assignmentId];
            return (
              <Card key={submission.id} className="flex flex-col">
                <CardHeader>
                  <CardTitle className="text-lg">{assignment?.title || 'Devoir inconnu'}</CardTitle>
                  <CardDescription>
                    Soumis le {format(submission.submittedAt.toDate(), 'PPp', { locale: fr })}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-gray-500">Fichier :</span>
                      {submission.fileUrl ? (
                        <a
                          href={submission.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center text-sm text-indigo-600 hover:text-indigo-900 truncate max-w-[200px]"
                        >
                          <FileText className="w-4 h-4 mr-1 flex-shrink-0" />
                          <span className="truncate">{submission.fileName}</span>
                        </a>
                      ) : (
                        <span className="text-sm text-gray-400 italic">Aucun fichier</span>
                      )}
                    </div>

                    {submission.textContent && (
                      <div className="mt-2 p-3 bg-gray-50 rounded text-sm text-gray-700 border border-gray-100 line-clamp-3">
                        {submission.textContent}
                      </div>
                    )}
                    
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-gray-500">Statut :</span>
                      {submission.grade !== undefined ? (
                        <Badge variant="success">Noté</Badge>
                      ) : (
                        <Badge variant="warning">En attente</Badge>
                      )}
                    </div>

                    {submission.grade !== undefined && (
                      <div className="bg-gray-50 p-4 rounded-lg border border-gray-100 mt-4">
                        <div className="flex justify-between items-center mb-2">
                          <span className="font-semibold text-gray-900">Note :</span>
                          <span className="text-xl font-bold text-indigo-600">{submission.grade}/100</span>
                        </div>
                        {submission.feedback && (
                          <div className="mt-3">
                            <span className="text-sm font-medium text-gray-700 flex items-center mb-1">
                              <MessageSquare className="w-4 h-4 mr-1" /> Commentaire :
                            </span>
                            <p className="text-sm text-gray-600 italic bg-white p-2 rounded border">{submission.feedback}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
