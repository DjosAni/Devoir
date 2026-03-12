import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../../firebase';
import { useAuth } from '../../contexts/AuthContext';
import { handleFirestoreError, OperationType } from '../../lib/utils';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Label } from '../../components/ui/label';
import { Textarea } from '../../components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../../components/ui/card';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { UploadCloud, ArrowLeft, FileText } from 'lucide-react';

export const SubmitAssignment: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [assignment, setAssignment] = useState<any>(null);
  const [file, setFile] = useState<File | null>(null);
  const [textContent, setTextContent] = useState('');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchAssignment = async () => {
      if (!id) return;
      try {
        const docRef = doc(db, 'assignments', id);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setAssignment({ id: docSnap.id, ...docSnap.data() });
        } else {
          console.error("No such document!");
          navigate('/student/assignments');
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `assignments/${id}`);
      } finally {
        setLoading(false);
      }
    };

    fetchAssignment();
  }, [id, navigate]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!file && !textContent.trim()) || !profile || !id) return;

    setUploading(true);
    setError(null);

    try {
      let downloadURL = null;
      let fileName = null;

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

        const storageRef = ref(storage, `submissions/${profile.uid}/${id}/${file.name}`);
        const uploadTask = uploadBytesResumable(storageRef, file);

        await new Promise<void>((resolve, reject) => {
          uploadTask.on(
            'state_changed',
            (snapshot) => {
              const prog = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
              setProgress(prog);
            },
            (uploadError) => {
              console.error("Upload failed", uploadError);
              reject(new Error("Erreur lors de l'upload du fichier. Vérifiez que Firebase Storage est activé."));
            },
            async () => {
              downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
              fileName = file.name;
              resolve();
            }
          );
        });
      }

      const submissionData: any = {
        assignmentId: id,
        studentId: profile.uid,
        studentName: profile.displayName || profile.email || 'Étudiant',
        submittedAt: serverTimestamp(),
      };

      if (downloadURL && fileName) {
        submissionData.fileUrl = downloadURL;
        submissionData.fileName = fileName;
      }

      if (textContent.trim()) {
        submissionData.textContent = textContent.trim();
      }

      await addDoc(collection(db, 'submissions'), submissionData);
      navigate('/student/submissions');
    } catch (err: any) {
      console.error("Create submission error:", err);
      setError(err.message || "Une erreur est survenue lors de la soumission.");
    } finally {
      setUploading(false);
    }
  };

  if (loading) return <div>Chargement...</div>;
  if (!assignment) return <div>Devoir introuvable.</div>;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Button variant="ghost" onClick={() => navigate(-1)} className="mb-4">
        <ArrowLeft className="w-4 h-4 mr-2" /> Retour
      </Button>

      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">{assignment.title}</CardTitle>
          <CardDescription>
            À rendre pour le : {format(assignment.dueDate.toDate(), 'PPp', { locale: fr })}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {assignment.fileName && (
            <div className="mb-6 p-4 bg-indigo-50 rounded-lg border border-indigo-100 flex items-center justify-between">
              <div className="flex items-center">
                <UploadCloud className="w-5 h-5 text-indigo-600 mr-2" />
                <span className="text-sm font-medium text-indigo-900">Fichier joint :</span>
              </div>
              <a 
                href={assignment.fileUrl} 
                target="_blank" 
                rel="noopener noreferrer" 
                className="text-sm text-indigo-600 hover:text-indigo-800 hover:underline font-medium truncate max-w-[200px]"
              >
                {assignment.fileName}
              </a>
            </div>
          )}
          <div className="prose max-w-none mb-8">
            <p className="text-gray-700 whitespace-pre-wrap">{assignment.description}</p>
          </div>

          <div className="border-t pt-6">
            <h3 className="text-lg font-medium mb-4">Soumettre votre travail</h3>
            <form onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <div className="p-3 text-sm text-red-500 bg-red-50 border border-red-200 rounded-md">
                  {error.includes('Missing or insufficient permissions') 
                    ? "Vous n'avez pas la permission de soumettre ce devoir. Vérifiez vos droits d'accès."
                    : error}
                </div>
              )}
              
              <div className="space-y-2">
                <Label htmlFor="text-content">Réponse texte (optionnel si fichier joint)</Label>
                <Textarea
                  id="text-content"
                  placeholder="Écrivez votre réponse ici..."
                  value={textContent}
                  onChange={(e) => setTextContent(e.target.value)}
                  rows={6}
                />
              </div>

              <div className="space-y-2">
                <Label>Fichier joint (optionnel si réponse texte)</Label>
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 flex flex-col items-center justify-center bg-gray-50">
                  <UploadCloud className="w-12 h-12 text-gray-400 mb-2" />
                  <Label htmlFor="file-upload" className="cursor-pointer text-indigo-600 hover:text-indigo-500 font-medium">
                    Sélectionner un fichier
                  </Label>
                  <Input
                    id="file-upload"
                    type="file"
                    className="hidden"
                    onChange={handleFileChange}
                    accept=".pdf,.doc,.docx,.zip,.rar"
                  />
                  <p className="text-sm text-gray-500 mt-1">
                    {file ? file.name : 'PDF, Word, ZIP (max 10MB)'}
                  </p>
                </div>
              </div>

              {uploading && file && (
                <div className="w-full bg-gray-200 rounded-full h-2.5">
                  <div className="bg-indigo-600 h-2.5 rounded-full" style={{ width: `${progress}%` }}></div>
                </div>
              )}

              <Button type="submit" className="w-full" disabled={(!file && !textContent.trim()) || uploading}>
                {uploading ? 'Envoi en cours...' : 'Envoyer le devoir'}
              </Button>
            </form>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
