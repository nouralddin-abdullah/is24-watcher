import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { CreateProfileInput, ProfileFilters } from "@is24/shared-types";

export function useStatus()        { return useQuery({ queryKey: ["status"],   queryFn: api.status, refetchInterval: 30_000 }); }
export function useProfiles()      { return useQuery({ queryKey: ["profiles"], queryFn: api.listProfiles }); }
export function useProfile(id: number | null) {
  return useQuery({ queryKey: ["profile", id], queryFn: () => api.getProfile(id!), enabled: id != null });
}
export function useSession()       { return useQuery({ queryKey: ["session"],  queryFn: api.session }); }
export function useHistory(profileId?: number, limit = 200) {
  return useQuery({ queryKey: ["history", profileId, limit], queryFn: () => api.history({ profileId, limit }) });
}

export function useCreateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateProfileInput) => api.createProfile(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["profiles"] }),
  });
}
export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: Partial<CreateProfileInput> }) => api.updateProfile(id, patch),
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["profiles"] });
      qc.invalidateQueries({ queryKey: ["profile", vars.id] });
    },
  });
}
export function useDeleteProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.deleteProfile(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["profiles"] }),
  });
}
export function useRunNow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.runNow(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["status"] });
      qc.invalidateQueries({ queryKey: ["history"] });
      qc.invalidateQueries({ queryKey: ["profiles"] });
    },
  });
}
export function usePreview() {
  return useMutation({
    mutationFn: ({ filters, sort }: { filters: ProfileFilters; sort?: number }) => api.preview(filters, sort),
  });
}
export function useTestWebhook() {
  return useMutation({
    mutationFn: (url: string) => api.testWebhook(url),
  });
}
export function useOpenBrowserForReauth() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.openBrowser(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["session"] }),
  });
}
