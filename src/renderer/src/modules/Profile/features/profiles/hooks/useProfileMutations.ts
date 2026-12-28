import { toastService } from '@renderer/components/ui/Toast';
import { profileApi } from '@renderer/modules/Profile/shared/profile.api';
import type { Profile as ProfileRecord, ProfileSource } from '../../../shared/types';
import type { ProfileDraft } from '../components/modals/CreateProfileModal/create-profile-modal.types';
import type { GroupDraft } from '../components/modals/GroupModal';
import type { ImportResult } from '../components/modals/ImportProfilesModal/import-profiles.types';
import { toProfileInput } from '../utils/profile.util';
import type { StateSetter } from '../../../shared/types/state.types';

interface ProfileMutationDeps {
  run: (task: () => Promise<void>) => Promise<void>;
  reload: () => Promise<void>;
  setProfiles: StateSetter<ProfileRecord[]>;
  setSources: StateSetter<ProfileSource[]>;
  setActiveSourceId: (id: string) => void;
  setSelectedId: StateSetter<string | null>;
  setCheckedIds: StateSetter<Set<string>>;
  setQueryDrawer: (value: null) => void;
  setDialog: (value: null) => void;
  checkedIds: Set<string>;
  deleteIds: string[];
}

export function useProfileMutations({
  run,
  reload,
  setProfiles,
  setSources,
  setActiveSourceId,
  setSelectedId,
  setCheckedIds,
  setQueryDrawer,
  setDialog,
  checkedIds,
  deleteIds,
}: ProfileMutationDeps) {
  const createProfile = (draft: ProfileDraft): void => {
    void run(async () => {
      const record = await profileApi.profiles.create(toProfileInput(draft, draft.sourceId));
      setProfiles((prev) => [record, ...prev]);
      setSources((prev) =>
        prev.map((s) => (s.id === record.sourceId ? { ...s, count: s.count + 1 } : s)),
      );
      setActiveSourceId(draft.sourceId);
      setSelectedId(record.id);
      setQueryDrawer(null);
      setDialog(null);
      toastService.show({
        variant: 'success',
        title: 'Profile created',
        description: record.email,
      });
    });
  };

  const importProfiles = ({ rows, target }: ImportResult): void => {
    void run(async () => {
      let sourceId: string;
      if (target.kind === 'new') {
        const source = await profileApi.sources.create({
          name: target.name,
          type: 'local',
          browsers: ['chrome'],
          description: 'Created from import',
        });
        setSources((prev) => [...prev, source]);
        sourceId = source.id;
      } else {
        sourceId = target.sourceId;
      }
      await profileApi.profiles.createMany(rows.map((r) => toProfileInput(r, sourceId)));
      await reload();
      setActiveSourceId(sourceId);
      setCheckedIds(new Set());
      setDialog(null);
      toastService.show({
        variant: 'success',
        title: 'Profiles imported',
        description: `${rows.length} profile${rows.length === 1 ? '' : 's'}`,
      });
    });
  };

  const assignGroup = ({ name, purpose }: GroupDraft): void => {
    const ids = Array.from(checkedIds);
    const nextPurpose = purpose as ProfileRecord['purpose'];
    void run(async () => {
      await profileApi.profiles.updateMany({ ids }, { group: name, purpose: nextPurpose });
      setProfiles((prev) =>
        prev.map((p) => (checkedIds.has(p.id) ? { ...p, group: name, purpose: nextPurpose } : p)),
      );
      setDialog(null);
      toastService.show({
        variant: 'success',
        title: 'Group assigned',
        description: `${ids.length} profile${ids.length === 1 ? '' : 's'} → ${name}`,
      });
    });
  };

  const renameGroup = (oldName: string, { name, purpose }: GroupDraft): void => {
    const nextPurpose = purpose as ProfileRecord['purpose'];
    void run(async () => {
      await profileApi.profiles.updateMany(
        { where: { group: oldName } },
        { group: name, purpose: nextPurpose },
      );
      setProfiles((prev) =>
        prev.map((p) => (p.group === oldName ? { ...p, group: name, purpose: nextPurpose } : p)),
      );
      toastService.show({ variant: 'success', title: 'Group updated', description: name });
    });
  };

  const deleteGroup = (name: string): void => {
    void run(async () => {
      await profileApi.profiles.updateMany({ where: { group: name } }, { group: 'Ungrouped' });
      setProfiles((prev) => prev.map((p) => (p.group === name ? { ...p, group: 'Ungrouped' } : p)));
      toastService.show({ variant: 'success', title: 'Group deleted', description: name });
    });
  };

  const confirmDelete = (): void => {
    const gone = new Set(deleteIds);
    void run(async () => {
      await profileApi.profiles.removeMany(Array.from(gone));
      setProfiles((prev) => prev.filter((p) => !gone.has(p.id)));
      setSelectedId((prev) => (prev && gone.has(prev) ? null : prev));
      setCheckedIds((prev) => new Set([...prev].filter((id) => !gone.has(id))));
      toastService.show({
        variant: 'success',
        title: 'Profiles deleted',
        description: `${gone.size} profile${gone.size === 1 ? '' : 's'}`,
      });
    });
  };

  const openProfileFolder = (profile: ProfileRecord): void => {
    void run(async () => {
      await profileApi.profiles.openFolder(profile.id);
      toastService.show({ variant: 'success', title: 'Folder opened', description: profile.email });
    });
  };

  return {
    createProfile,
    importProfiles,
    assignGroup,
    renameGroup,
    deleteGroup,
    confirmDelete,
    openProfileFolder,
  };
}
