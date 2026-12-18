import { useState } from 'react';
import {
  Check,
  FolderPlus,
  Loader2,
  Pencil,
  Play,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { formatIndianDate } from '../lib/i18n';
import type { ActiveAudioTrack } from '../components/MiniPlayerBar';
import type { GenerationRecord, ProjectRecord } from '../types/studio';

interface ProjectsViewProps {
  isAuthenticated: boolean;
  projects: ProjectRecord[];
  generations: GenerationRecord[];
  onProjectCreated: (project: ProjectRecord) => void;
  onProjectUpdated?: (project: ProjectRecord) => void;
  onProjectDeleted: (id: number) => void;
  onPlayTrack: (track: ActiveAudioTrack) => void;
  onOpenInEditor: (track: ActiveAudioTrack) => void;
  onToast: (kind: 'success' | 'error' | 'info', message: string) => void;
  onRequireAuth: () => void;
}

const CATEGORIES = ['Voiceover', 'Podcast', 'Sound Design', 'Narration', 'Mix'];

export function ProjectsView({
  isAuthenticated,
  projects,
  generations,
  onProjectCreated,
  onProjectUpdated,
  onProjectDeleted,
  onPlayTrack,
  onOpenInEditor,
  onToast,
  onRequireAuth,
}: ProjectsViewProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Voiceover');
  const [isCreating, setIsCreating] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (title.trim().length < 2) {
      onToast('error', 'Project title must be at least 2 characters.');
      return;
    }
    setIsCreating(true);
    try {
      const res = await authFetch('/api/projects', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          category,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to create project.');
      onProjectCreated(json.project);
      setSelectedProjectId(json.project.id);
      setTitle('');
      setDescription('');
      onToast('success', 'Project created.');
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Failed to create project.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await authFetch(`/api/projects/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete project.');
      onProjectDeleted(id);
      if (selectedProjectId === id) setSelectedProjectId(null);
      onToast('info', 'Project deleted. Clips remain in Generation History.');
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleRenameSave = async (project: ProjectRecord) => {
    const trimmed = editTitle.trim();
    if (trimmed.length < 2) {
      onToast('error', 'Project title must be at least 2 characters.');
      return;
    }
    setIsSavingEdit(true);
    try {
      const res = await authFetch(`/api/projects/${project.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ title: trimmed }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to rename project.');
      onProjectUpdated?.(json.project);
      setEditingId(null);
      onToast('success', 'Project updated.');
    } catch (err: unknown) {
      onToast('error', err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const activeProject =
    projects.find((p) => p.id === selectedProjectId) ?? projects[0] ?? null;
  const projectClips = activeProject
    ? generations.filter((g) => g.projectId === activeProject.id)
    : [];

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#8175C9]">
          Cloud Workspaces
        </p>
        <h1 className="text-2xl sm:text-3xl font-semibold text-[#252432] tracking-[-0.025em] mt-1">
          My Projects
        </h1>
        <p className="text-sm text-[#777783] mt-1">
          Organize generated narration, sound design clips, and mastered mixes into dedicated studio workspaces.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleCreate}
          className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-4 h-fit luxury-shadow"
        >
          <div className="flex items-center gap-2">
            <FolderPlus className="w-4 h-4 text-[#8175C9]" strokeWidth={1.6} />
            <h2 className="text-base font-semibold text-[#252432]">Create Project</h2>
          </div>

          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1">
              Project Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Episode 12 — Launch Trailer"
              className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] px-3.5 py-2.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9]"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[#777783] mb-1">
              Description (optional)
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Notes on voice direction, pacing, or target mix..."
              className="w-full rounded-xl bg-[#F8F8FB] border border-[#ECECF1] p-3.5 text-sm text-[#252432] focus:outline-none focus:border-[#8175C9]"
            />
          </div>

          <button
            type="submit"
            disabled={isCreating}
            className="w-full py-2.5 min-h-[44px] rounded-xl bg-[#8175C9] hover:bg-[#6E62B6] text-sm font-medium text-white flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            {isCreating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FolderPlus className="w-4 h-4" strokeWidth={1.75} />
            )}
            <span>Create Workspace</span>
          </button>
        </form>

        <div className="lg:col-span-2 space-y-6">
          {projects.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#ECECF1] p-12 text-center luxury-shadow">
              <p className="text-sm text-[#777783]">
                You have not created any projects yet. Use the form on the left to start your first workspace.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {projects.map((p) => {
                  const isActive = activeProject?.id === p.id;
                  return (
                    <div
                      key={p.id}
                      onClick={() => setSelectedProjectId(p.id)}
                      className={`rounded-2xl p-5 border cursor-pointer transition-all luxury-shadow ${
                        isActive
                          ? 'bg-[#F4F2FB] border-[#8175C9]'
                          : 'bg-white border-[#ECECF1] hover:border-[#B6A8E8]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          {editingId === p.id ? (
                            <div
                              className="flex items-center gap-1.5"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <input
                                type="text"
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                className="w-full rounded-lg bg-white border border-[#8175C9] px-2.5 py-1 text-xs text-[#252432] focus:outline-none"
                                aria-label="Edit project title"
                              />
                              <button
                                type="button"
                                disabled={isSavingEdit}
                                onClick={() => void handleRenameSave(p)}
                                className="p-1.5 rounded-lg bg-[#8175C9] text-white"
                                aria-label="Save project title"
                              >
                                <Check className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="p-1.5 rounded-lg bg-white border border-[#ECECF1] text-[#777783]"
                                aria-label="Cancel edit"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <h3 className="text-sm font-semibold text-[#252432] truncate">
                              {p.title}
                            </h3>
                          )}
                          <p className="text-xs text-[#777783] mt-0.5">
                            {p.category} · <span className="font-mono-tabular">{p.clipCount ?? 0}</span> clips
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingId(p.id);
                              setEditTitle(p.title);
                            }}
                            className="p-1.5 rounded-lg text-[#777783] hover:text-[#8175C9] hover:bg-white"
                            aria-label={`Rename ${p.title}`}
                          >
                            <Pencil className="w-3.5 h-3.5" strokeWidth={1.6} />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleDelete(p.id);
                            }}
                            className="p-1.5 rounded-lg text-[#777783] hover:text-[#C84655] hover:bg-white"
                            aria-label={`Delete ${p.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                          </button>
                        </div>
                      </div>
                      {p.description && (
                        <p className="text-xs text-[#777783] mt-2 line-clamp-2">{p.description}</p>
                      )}
                    </div>
                  );
                })}
              </div>

              {activeProject && (
                <div className="rounded-2xl bg-white border border-[#ECECF1] p-4 sm:p-6 space-y-4 luxury-shadow">
                  <div>
                    <h2 className="text-base font-semibold text-[#252432]">
                      {activeProject.title} — Attached Clips
                    </h2>
                    <p className="text-xs text-[#777783] mt-0.5">
                      {projectClips.length} audio assets assigned to this project
                    </p>
                  </div>

                  {projectClips.length === 0 ? (
                    <p className="text-sm text-[#777783] py-4">
                      No clips attached yet. Select this project when generating Speech, SFX, or exporting from the Audio Editor.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#ECECF1]">
                      {projectClips.map((clip) => (
                        <div
                          key={clip.id}
                          className="py-3 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <button
                              type="button"
                              disabled={!clip.audioBase64}
                              onClick={() =>
                                onPlayTrack({
                                  id: `proj-clip-${clip.id}`,
                                  title: clip.title,
                                  subtitle: `${clip.type.toUpperCase()} · ${clip.durationSec}s`,
                                  audioBase64: clip.audioBase64,
                                  durationSec: clip.durationSec,
                                })
                              }
                              className="w-9 h-9 rounded-xl bg-[#F8F8FB] border border-[#ECECF1] hover:bg-[#8175C9] hover:text-white text-[#252432] flex items-center justify-center shrink-0 transition-colors"
                              aria-label={`Play ${clip.title}`}
                            >
                              <Play className="w-3.5 h-3.5 ml-0.5" strokeWidth={1.6} />
                            </button>
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-[#252432] truncate">
                                {clip.title}
                              </p>
                              <p className="text-xs text-[#777783] font-mono-tabular">
                                {clip.type.toUpperCase()} · {clip.durationSec}s ·{' '}
                                {formatIndianDate(clip.createdAt)}
                              </p>
                            </div>
                          </div>
                          {clip.audioBase64 && (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenInEditor({
                                  id: `proj-edit-${clip.id}`,
                                  title: clip.title,
                                  subtitle: `${clip.type.toUpperCase()} · ${clip.durationSec}s`,
                                  audioBase64: clip.audioBase64,
                                  durationSec: clip.durationSec,
                                })
                              }
                              className="px-3.5 py-2 min-h-[36px] rounded-xl bg-[#F8F8FB] border border-[#ECECF1] hover:border-[#B6A8E8] text-xs font-medium text-[#252432] flex items-center gap-1.5 shrink-0"
                            >
                              <Sliders className="w-3.5 h-3.5 text-[#8175C9]" strokeWidth={1.6} />
                              <span>Edit</span>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
