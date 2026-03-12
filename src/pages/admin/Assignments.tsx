import React, { useState, useEffect } from 'react';
import { collection, onSnapshot, addDoc, deleteDoc, doc, serverTimestamp, Timestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../../firebase';
import { useAuth } from '../../contexts/AuthContext';
import { handleFirestoreError, OperationType } from '../../lib/utils';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Textarea } from '../../components/ui/textarea';
import { Label } from '../../components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../../components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/table';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Trash2, Plus } from 'lucide-react';

interface Assignment {
  id: string;
  title: string;
  description: string;
  dueDate: Timestamp;
  createdAt: Timestamp;
  createdBy: string;
  fileUrl?: string;
  fileName?: string;
}

export const AdminAssignments: React.FC = () => {
  const { profile } = useAuth();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onSnapshot(
      collection(db, 'assignments'),
      (snapshot) => {
        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as Assignment[];
        // Sort by due date descending
        data.sort((a, b) => b.dueDate.toMillis() - a.dueDate.toMillis());
        setAssignments(data);
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching assignments:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    setUploading(true);
    setError(null);

    try {
      let fileUrl = '';
      let fileName = '';

      if (file) {
        const allowedExtensions = ['.zip', '.pdf', '.docx'];
        const isAllowed = allowedExtensions.some(ext => file.name.toLowerCase().endsWith(ext));
        if (!isAllowed) {
          setError("Seuls les fichiers ZIP, PDF et DOCX sont autorisés.");
          setUploading(false);
          return;
        }
        if (file.size > 10 * 1024 * 1024) {
          setError("La taille du fichier ne doit pas dépasser 10 MB.");
          setUploading(false);
          return;
        }

        try {
          const fileRef = ref(storage, `assignments/${Date.now()}_${file.name}`);
          await uploadBytes(fileRef, file);
          fileUrl = await getDownloadURL(fileRef);
          fileName = file.name;
        } catch (uploadError: any) {
          console.error("Upload error:", uploadError);
          throw new Error("Erreur lors de l'upload du fichier. Vérifiez que Firebase Storage est activé.");
        }
      }

      const assignmentData: any = {
        title,
        description,
        dueDate: Timestamp.fromDate(new Date(dueDate)),
        createdAt: serverTimestamp(),
        createdBy: profile.uid,
      };

      if (fileUrl) {
        assignmentData.fileUrl = fileUrl;
        assignmentData.fileName = fileName;
      }

      await addDoc(collection(db, 'assignments'), assignmentData);
      setIsDialogOpen(false);
      setTitle('');
      setDescription('');
      setDueDate('');
      setFile(null);
    } catch (err: any) {
      console.error("Create assignment error:", err);
      setError(err.message || "Une erreur est survenue lors de la création.");
    } finally {
      setUploading(false);
    }
  };

  const [deleteId, setDeleteId] = useState<string | null>(null);

  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteDoc(doc(db, 'assignments', deleteId));
      setDeleteId(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `assignments/${deleteId}`);
    }
  };

  const handleDelete = (id: string) => {
    setDeleteId(id);
  };

  if (loading) return <div>Chargement...</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">Gestion des Devoirs</h1>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="mr-2 h-4 w-4" /> Nouveau Devoir</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Créer un nouveau devoir</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
              {error && (
                <div className="p-3 text-sm text-red-500 bg-red-50 border border-red-200 rounded-md">
                  {error.includes('Missing or insufficient permissions') 
                    ? "Vous n'avez pas la permission de créer un devoir. Vérifiez vos droits d'accès."
                    : error}
                </div>
              )}
              <div>
                <Label htmlFor="title">Titre</Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="dueDate">Date limite</Label>
                <Input
                  id="dueDate"
                  type="datetime-local"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label htmlFor="file">Fichier joint (ZIP, PDF, DOCX - Max 10MB)</Label>
                <Input
                  id="file"
                  type="file"
                  accept=".zip,.pdf,.docx"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </div>
              <Button type="submit" className="w-full" disabled={uploading}>
                {uploading ? 'Création en cours...' : 'Créer'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Titre</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Fichier</TableHead>
                <TableHead>Date limite</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {assignments.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-gray-500">
                    Aucun devoir créé.
                  </TableCell>
                </TableRow>
              ) : (
                assignments.map((assignment) => (
                  <TableRow key={assignment.id}>
                    <TableCell className="font-medium">{assignment.title}</TableCell>
                    <TableCell className="max-w-xs truncate">{assignment.description}</TableCell>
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
                      {format(assignment.dueDate.toDate(), 'PPp', { locale: fr })}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDelete(assignment.id)}
                        className="text-red-500 hover:text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmer la suppression</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-gray-700">Êtes-vous sûr de vouloir supprimer ce devoir ? Cette action est irréversible.</p>
          </div>
          <div className="flex justify-end space-x-2">
            <Button variant="outline" onClick={() => setDeleteId(null)}>Annuler</Button>
            <Button variant="destructive" onClick={confirmDelete}>Supprimer</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};
