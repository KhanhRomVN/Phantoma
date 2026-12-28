import { toastService } from '@renderer/components/ui/Toast';
import { profileApi } from '@renderer/modules/Profile/shared/profile.api';
import type { Profile as ProfileRecord, ProfileSource } from '../../../shared/types';
import type { ImportSourceDraft, SourceDraft } from '../components/SourceModal/source-modal.types';
import { ALL_SOURCES_ID } from '../constants/source.constants';
import type { StateSetter } from '../../../shared/types/state.types';

interface SourceMutationDeps {
  run: (task: () => Promise<void>) => Promise<void>;
  reload: () => Promise<void>;
  sources: ProfileSource[];
  activeSourceId: string;
  editSourceId: string | null;
  setSources: StateSetter<ProfileSource[]>;
  setProfiles: StateSetter<ProfileRecord[]>;
  setActiveSourceId: (id: string) => void;
  setSelectedId: (id: string | null) => void;
  setCheckedIds: (ids: Set<string>) => void;
  setEditSourceId: (id: string | null) => void;
  setDialog: (value: null) => void;
}

export function useSourceMutations({
  run,
  reload,
  sources,
  activeSourceId,
  editSourceId,
  setSources,
  setProfiles,
  setActiveSourceId,
  setSelectedId,
  setCheckedIds,
  setEditSourceId,
  setDialog,
}: SourceMutationDeps) {
  const createSource = (draft: SourceDraft): void => {
    void run(async () => {
      const source = await profileApi.sources.create({
        name: draft.name,
        type: draft.type,
        browsers: draft.browsers,
        description: draft.description,
        location: draft.location,
      });
      setSources((prev) => [...prev, source]);
      setActiveSourceId(source.id);
      setCheckedIds(new Set());
      setDialog(null);
      toastService.show({ variant: 'success', title: 'Source created', description: source.name });
    });
  };

  const updateSource = (draft: SourceDraft): void => {
    if (!editSourceId) return;
    void run(async () => {
      const updated = await profileApi.sources.update(editSourceId, {
        name: draft.name,
        location: draft.location,
      });
      setSources((prev) => prev.map((s) => (s.id === editSourceId ? updated : s)));
      setEditSourceId(null);
      setDialog(null);
      toastService.show({ variant: 'success', title: 'Source updated', description: updated.name });
    });
  };

  const importSource = (draft: ImportSourceDraft): void => {
    void run(async () => {
      const source = await profileApi.sources.import({
        name: draft.name,
        location: draft.location,
      });
      setSources((prev) => [...prev, source]);
      await reload();
      setActiveSourceId(source.id);
      setCheckedIds(new Set());
      setDialog(null);
      toastService.show({ variant: 'success', title: 'Source imported', description: source.name });
    });
  };

  const unlinkSource = (id: string): void => {
    const name = sources.find((s) => s.id === id)?.name;
    void run(async () => {
      await profileApi.sources.remove(id);
      setSources((prev) => prev.filter((s) => s.id !== id));
      setProfiles((prev) => prev.filter((p) => p.sourceId !== id));
      if (activeSourceId === id) {
        setActiveSourceId(sources.find((s) => s.id !== id)?.id ?? ALL_SOURCES_ID);
      }
      setCheckedIds(new Set());
      setSelectedId(null);
      toastService.show({ variant: 'success', title: 'Source unlinked', description: name });
    });
  };

  const afterTransfer = async (): Promise<void> => {
    await run(async () => {
      await reload();
      setCheckedIds(new Set());
      setDialog(null);
    });
  };

  return { createSource, updateSource, importSource, unlinkSource, afterTransfer };
}
