import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, doc, updateDoc, serverTimestamp, Timestamp, getDocs } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../contexts/AuthContext';
import { handleFirestoreError, OperationType } from '../../lib/utils';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Textarea } from '../../components/ui/textarea';
import { Label } from '../../components/ui/label';
import { Card, CardContent } from '../../components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../../components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table';
import { Badge } from '../../components/ui/badge';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Download, Edit, FileText } from 'lucide-react';

interface Submission {
  id: string;
  assignmentId: string;
  studentId: string;
  studentName: string;
  fileUrl?: string;
  fileName?: string;
  textContent?: string;
  submittedAt: Timestamp;
  grade?: number;
  feedback?: string;
  gradedAt?: Timestamp;
  gradedBy?: string;
}

interface Assignment {
  id: string;
  title: string;
}

export const AdminSubmissions: React.FC = () => {
  const { profile } = useAuth();
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // Form state
  const [grade, setGrade] = useState<number | ''>('');
  const [feedback, setFeedback] = useState('');

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchAssignments = async () => {
      try {
        const snap = await getDocs(collection(db, 'assignments'));
        const map: Record<string, string> = {};
        snap.forEach(doc => {
          map[doc.id] = doc.data().title;
        });
        setAssignments(map);
      } catch (error) {
        console.error("Error fetching assignments:", error);
      }
    };

    fetchAssignments();

    const unsubscribe = onSnapshot(
      collection(db, 'submissions'),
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
        console.error("Error fetching submissions:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const handleGradeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !selectedSubmission || grade === '') return;
    setError(null);

    try {
      await updateDoc(doc(db, 'submissions', selectedSubmission.id), {
        grade: Number(grade),
        feedback,
        gradedAt: serverTimestamp(),
        gradedBy: profile.uid,
      });
      setIsDialogOpen(false);
      setSelectedSubmission(null);
    } catch (err: any) {
      console.error("Grade submit error:", err);
      setError(err.message || "Une erreur est survenue lors de l'évaluation.");
    }
  };

  const openGradeDialog = (submission: Submission) => {
    setSelectedSubmission(submission);
    setGrade(submission.grade ?? '');
    setFeedback(submission.feedback || '');
    setError(null);
    setIsDialogOpen(true);
  };

  if (loading) return <div>Chargement...</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Soumissions des Étudiants</h1>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Étudiant</TableHead>
                <TableHead>Devoir</TableHead>
                <TableHead>Date de soumission</TableHead>
                <TableHead>Fichier</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {submissions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-gray-500">
                    Aucune soumission reçue.
                  </TableCell>
                </TableRow>
              ) : (
                submissions.map((submission) => (
                  <TableRow key={submission.id}>
                    <TableCell className="font-medium">{submission.studentName}</TableCell>
                    <TableCell>{assignments[submission.assignmentId] || 'Devoir inconnu'}</TableCell>
                    <TableCell>
                      {format(submission.submittedAt.toDate(), 'PPp', { locale: fr })}
                    </TableCell>
                    <TableCell>
                      {submission.fileUrl ? (
                        <a
                          href={submission.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center text-indigo-600 hover:text-indigo-900"
                        >
                          <FileText className="h-4 w-4 mr-1" />
                          <span className="truncate max-w-[150px]">{submission.fileName}</span>
                        </a>
                      ) : (
                        <span className="text-gray-500 italic text-sm">Texte uniquement</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {submission.grade !== undefined ? (
                        <Badge variant="success">Noté ({submission.grade}/100)</Badge>
                      ) : (
                        <Badge variant="warning">À noter</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openGradeDialog(submission)}
                      >
                        <Edit className="h-4 w-4 mr-2" />
                        {submission.grade !== undefined ? 'Modifier la note' : 'Noter'}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Évaluer la soumission</DialogTitle>
          </DialogHeader>
          {selectedSubmission && (
            <form onSubmit={handleGradeSubmit} className="space-y-4">
              {error && (
                <div className="p-3 text-sm text-red-500 bg-red-50 border border-red-200 rounded-md">
                  {error.includes('Missing or insufficient permissions') 
                    ? "Vous n'avez pas la permission de noter cette soumission."
                    : error}
                </div>
              )}
              <div className="bg-gray-50 p-4 rounded-md mb-4">
                <p className="text-sm font-medium">Étudiant : {selectedSubmission.studentName}</p>
                <p className="text-sm text-gray-600">Devoir : {assignments[selectedSubmission.assignmentId]}</p>
                
                {selectedSubmission.textContent && (
                  <div className="mt-4 p-3 bg-white border rounded text-sm text-gray-700 whitespace-pre-wrap">
                    <span className="font-semibold block mb-1">Réponse texte :</span>
                    {selectedSubmission.textContent}
                  </div>
                )}

                {selectedSubmission.fileUrl && (
                  <a
                    href={selectedSubmission.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex items-center text-sm text-indigo-600 hover:text-indigo-900"
                  >
                    <Download className="h-4 w-4 mr-1" />
                    Télécharger le fichier joint
                  </a>
                )}
              </div>
              <div>
                <Label htmlFor="grade">Note (sur 100)</Label>
                <Input
                  id="grade"
                  type="number"
                  min="0"
                  max="100"
                  value={grade}
                  onChange={(e) => setGrade(e.target.value ? Number(e.target.value) : '')}
                  required
                />
              </div>
              <div>
                <Label htmlFor="feedback">Commentaires / Feedback</Label>
                <Textarea
                  id="feedback"
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  rows={4}
                />
              </div>
              <Button type="submit" className="w-full">Enregistrer l'évaluation</Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
