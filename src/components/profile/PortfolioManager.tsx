// ============================================================
// VoiceHire — Worker Work Portfolio Manager & Gallery
// Allows workers to add, edit, and delete completed work
// entries with validated photo uploads (no fabricated photos).
// ============================================================

import { useState } from 'react';
import { Plus, Trash2, Pencil, Image as ImageIcon, Calendar, MapPin } from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { Input } from '../ui/Input';
import { Select } from '../ui/Select';
import { TextArea } from '../ui/TextArea';
import { Modal } from '../ui/Modal';
import { PROFESSION_LABELS, type PortfolioItem, type Profession, type Worker } from '../../types/index.ts';
import { readValidatedImageFile } from '../../engine/imageUpload.ts';
import { generateId } from '../../store/index.ts';
import { useLanguage } from '../../i18n/useLanguage.ts';

interface PortfolioManagerProps {
  worker: Worker;
  editable?: boolean;
  onSavePortfolio?: (nextPortfolio: PortfolioItem[]) => void;
}

const PROFESSIONS = Object.entries(PROFESSION_LABELS) as [Profession, string][];

export function PortfolioManager({
  worker,
  editable = false,
  onSavePortfolio,
}: PortfolioManagerProps) {
  const { tProfession } = useLanguage();
  const items = worker.portfolio ?? [];

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<Profession>(worker.profession);
  const [completionPeriod, setCompletionPeriod] = useState('');
  const [location, setLocation] = useState(worker.city ?? worker.location);
  const [skillsText, setSkillsText] = useState(worker.skills.slice(0, 3).join(', '));
  const [projectSize, setProjectSize] = useState('');
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [error, setError] = useState('');

  function openNewModal() {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setCategory(worker.profession);
    setCompletionPeriod('');
    setLocation(worker.city ?? worker.location);
    setSkillsText(worker.skills.slice(0, 3).join(', '));
    setProjectSize('');
    setPhotoUrls([]);
    setError('');
    setIsModalOpen(true);
  }

  function openEditModal(item: PortfolioItem) {
    setEditingId(item.id);
    setTitle(item.title);
    setDescription(item.description);
    setCategory(item.category);
    setCompletionPeriod(item.completionPeriod ?? '');
    setLocation(item.location ?? '');
    setSkillsText(item.skills.join(', '));
    setProjectSize(item.projectSize ?? '');
    setPhotoUrls(item.photoUrls);
    setError('');
    setIsModalOpen(true);
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await readValidatedImageFile(file);
    if (!res.ok || !res.dataUrl) {
      setError(res.error ?? 'Failed to upload image.');
      return;
    }
    setError('');
    setPhotoUrls((prev) => [...prev.slice(0, 3), res.dataUrl!]);
  }

  function handleSaveEntry(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      setError('Please enter both a work title and description.');
      return;
    }
    const skills = skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const entry: PortfolioItem = {
      id: editingId ?? generateId('pf_'),
      title: title.trim(),
      description: description.trim(),
      category,
      photoUrls,
      completionPeriod: completionPeriod.trim() || undefined,
      location: location.trim() || undefined,
      skills,
      projectSize: projectSize.trim() || undefined,
      createdAt: new Date().toISOString().split('T')[0],
      isDemo: worker.isDemo,
    };

    const next = editingId
      ? items.map((i) => (i.id === editingId ? entry : i))
      : [entry, ...items];

    onSavePortfolio?.(next);
    setIsModalOpen(false);
  }

  function handleDeleteEntry(id: string) {
    onSavePortfolio?.(items.filter((i) => i.id !== id));
  }

  return (
    <Card padding="md" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-ink-900">Work Portfolio</h3>
          <p className="text-xs text-ink-500">
            Completed projects and real work evidence ({items.length})
          </p>
        </div>
        {editable && (
          <Button type="button" size="sm" onClick={openNewModal}>
            <Plus size={14} className="mr-1.5" aria-hidden="true" />
            Add Work Project
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="p-4 rounded-xl bg-surface-100 border border-dashed border-surface-300 text-center space-y-1">
          <p className="text-sm font-medium text-ink-700">No portfolio entries yet</p>
          <p className="text-xs text-ink-500">
            {editable
              ? 'Add completed jobs and photos so hirers can evaluate your real work.'
              : 'This worker has not uploaded portfolio entries yet.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-surface-300 bg-surface-50 overflow-hidden flex flex-col justify-between"
            >
              {item.photoUrls.length > 0 ? (
                <img
                  src={item.photoUrls[0]}
                  alt={item.title}
                  className="w-full h-36 object-cover bg-surface-200"
                />
              ) : (
                <div className="w-full h-24 bg-surface-100 flex items-center justify-center text-ink-400">
                  <ImageIcon size={24} aria-hidden="true" />
                </div>
              )}

              <div className="p-3.5 space-y-2 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-semibold text-sm text-ink-900">{item.title}</h4>
                  <Badge variant={item.isDemo ? 'default' : 'success'}>
                    {item.isDemo ? 'Demo' : tProfession(item.category)}
                  </Badge>
                </div>
                <p className="text-xs text-ink-700 leading-relaxed">{item.description}</p>
                <div className="flex flex-wrap gap-2 text-[11px] text-ink-500">
                  {item.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={11} aria-hidden="true" />
                      {item.location}
                    </span>
                  )}
                  {item.completionPeriod && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar size={11} aria-hidden="true" />
                      {item.completionPeriod}
                    </span>
                  )}
                </div>
                {item.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {item.skills.map((s) => (
                      <span
                        key={s}
                        className="text-[10px] px-2 py-0.5 rounded bg-white border border-surface-200 text-ink-700"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {editable && (
                <div className="px-3.5 py-2 border-t border-surface-200 bg-white flex justify-end gap-2">
                  <Button type="button" size="sm" variant="ghost" onClick={() => openEditModal(item)}>
                    <Pencil size={13} className="mr-1" aria-hidden="true" />
                    Edit
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => handleDeleteEntry(item.id)}
                  >
                    <Trash2 size={13} className="mr-1 text-accent-red" aria-hidden="true" />
                    Delete
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {editable && (
        <Modal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title={editingId ? 'Edit Portfolio Work' : 'Add Completed Work to Portfolio'}
          size="md"
        >
          <form onSubmit={handleSaveEntry} className="space-y-4">
            <Input
              label="Work Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., 2BHK Interior House Painting"
              required
            />
            <TextArea
              label="Work Description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what work you completed (avoid sharing customer private address)"
              rows={3}
              required
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Select
                label="Profession / Category"
                value={category}
                onChange={(e) => setCategory(e.target.value as Profession)}
                options={PROFESSIONS.map(([val]) => ({ value: val, label: tProfession(val) }))}
              />
              <Input
                label="Completion Period (Optional)"
                value={completionPeriod}
                onChange={(e) => setCompletionPeriod(e.target.value)}
                placeholder="e.g., Nov 2026"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="City / Area (Optional)"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Hyderabad"
              />
              <Input
                label="Project Size (Optional)"
                value={projectSize}
                onChange={(e) => setProjectSize(e.target.value)}
                placeholder="e.g., 2BHK / 3 Days"
              />
            </div>
            <Input
              label="Skills Used (comma-separated)"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="Wall Painting, Wall Putty"
            />
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-ink-700">
                Work Photos (JPG/PNG/WebP, max 500 KB each)
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handlePhotoUpload}
                className="block w-full text-xs text-ink-700 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-surface-300 file:bg-surface-100 file:text-xs file:font-semibold"
              />
              {photoUrls.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {photoUrls.map((url, idx) => (
                    <div key={idx} className="relative">
                      <img src={url} alt={`Work ${idx + 1}`} className="w-16 h-16 rounded-lg object-cover border" />
                      <button
                        type="button"
                        onClick={() => setPhotoUrls((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-ink-900 text-white text-[10px] cursor-pointer"
                        aria-label="Remove photo"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {error && <p className="text-xs text-accent-red font-medium">{error}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setIsModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Publish Portfolio Entry</Button>
            </div>
          </form>
        </Modal>
      )}
    </Card>
  );
}
