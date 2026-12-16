/* eslint-disable */
// Extracted from RolePermissions.tsx
// Exports: PermissionsCrudView, CustomRolesCrudView

import api from '../../../services/api';
import toast from 'react-hot-toast';
import { useCompanyId } from '../../../features/settings/rbac/rbac-policy-views';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRbac } from '../../../hooks/useRbac';
import { useMemo, useState } from 'react';
import { Copy, Edit, Lock, Plus, RefreshCw, Save, Search, ToggleLeft, ToggleRight, Trash2, Users } from 'lucide-react';
import { applyTemplate } from './rbac-data';
import { ROLE_METADATA } from '../../../rbac';
import { PERMISSION_CATEGORIES } from './rbac-policy-views';
import type { DbPermission, DbRole } from './rbac-policy-views';
import { ROLE_TEMPLATES } from './rbac-data';
export function PermissionsCrudView() {
  const companyId = useCompanyId();
  const qc        = useQueryClient();
  const { can }   = useRbac();
  const canWrite  = can('role_permissions:write') || can('settings:write');

  const { data: perms, isLoading, isError } = useQuery({
    queryKey: ['permissions', companyId],
    queryFn: async () => {
      const res = await api.get('/settings/rbac/permissions', {
        params: { ...(companyId ? { companyId } : {}) },
      });
      return (res.data?.data ?? res.data ?? []) as DbPermission[];
    },
    placeholderData: [],
  });

  const mutation = useMutation({
    mutationFn: async ({ action, id, data }: { action: string; id?: string; data?: any }) => {
      if (action === 'create')
        return api.post('/settings/rbac/permissions', data).then(r => r.data?.data ?? r.data);
      if (action === 'update')
        return api.patch(`/settings/rbac/permissions/${id}`, data).then(r => r.data?.data ?? r.data);
      if (action === 'toggle')
        return api.patch(`/settings/rbac/permissions/${data.permissionId}/toggle`, { isActive: data.isActive }).then(r => r.data?.data ?? r.data);
      if (action === 'delete')
        return api.delete(`/settings/rbac/permissions/${id}`).then(r => r.data?.data ?? r.data);
      if (action === 'seed')
        return api.post('/settings/rbac/permissions/seed', { companyId: data?.companyId }).then(r => r.data?.data ?? r.data);
      return Promise.resolve();
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['permissions', companyId] }); },
  });

  const [editing, setEditing] = useState<DbPermission | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', category: 'other', isActive: true });

  const handleCreate = async () => {
    try {
      await mutation.mutateAsync({ action: 'create', data: form });
      toast.success('Permission created');
      setIsModalOpen(false);
      setForm({ name: '', description: '', category: 'other', isActive: true });
    } catch (e: any) { toast.error(e?.message ?? 'Failed to create permission'); }
  };

  const handleUpdate = async () => {
    if (!editing) return;
    try {
      await mutation.mutateAsync({ action: 'update', id: editing.id, data: form });
      toast.success('Permission updated');
      setIsModalOpen(false);
      setEditing(null);
    } catch (e: any) { toast.error(e?.message ?? 'Failed to update permission'); }
  };

  const handleToggle = async (perm: DbPermission) => {
    try {
      await mutation.mutateAsync({ action: 'toggle', data: { permissionId: perm.id, isActive: !perm.isActive } });
      toast.success(`Permission ${!perm.isActive ? 'enabled' : 'disabled'}`);
    } catch (e: any) { toast.error(e?.message ?? 'Failed to toggle permission'); }
  };

  const handleDelete = async (perm: DbPermission) => {
    if (!confirm(`Delete permission "${perm.name}"? This cannot be undone.`)) return;
    try {
      await mutation.mutateAsync({ action: 'delete', id: perm.id });
      toast.success('Permission deleted');
    } catch (e: any) { toast.error(e?.message ?? 'Failed to delete permission'); }
  };

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', description: '', category: 'system', isActive: true });
    setIsModalOpen(true);
  };

  const openEdit = (perm: DbPermission) => {
    setEditing({ ...perm });
    setForm({ name: perm.name, description: perm.description ?? '', category: perm.category ?? 'other', isActive: perm.isActive });
    setIsModalOpen(true);
  };

  const grouped = useMemo(() => {
    if (!perms) return {};
    const groups: Record<string, DbPermission[]> = {};
    for (const p of perms) {
      const cat = p.category ?? 'other';
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(p);
    }
    return groups;
  }, [perms]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search permissions…"
              className="pl-9 pr-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-300 focus:outline-none focus:border-[var(--pro-azure)]"
            />
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">{perms?.length ?? 0} permissions</span>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => mutation.mutateAsync({ action: 'seed', data: { companyId } })
              .then(() => qc.invalidateQueries({ queryKey: ['permissions', companyId] }))
              .then(() => toast.success('Seeded default permissions'))
              .catch((e: any) => toast.error(e?.message ?? 'Seed failed'))}
            disabled={!canWrite || mutation.isPending}
            className="ovds-btn-secondary flex items-center gap-1.5 text-xs"
          >
            <RefreshCw className="w-3 h-3" /> Seed Defaults
          </button>
          <button
            onClick={openCreate}
            disabled={!canWrite}
            className="ovds-btn-primary flex items-center gap-1.5 text-xs"
          >
            <Plus className="w-3 h-3" /> Add Permission
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3].map(i => <div key={i} className="h-14 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse" />)}
        </div>
      ) : isError ? (
        <div className="text-center py-8 text-slate-500">Failed to load permissions.</div>
      ) : (
        <div className="space-y-4">
          {Object.entries(grouped).map(([category, categoryPerms]) => (
            <div key={category} className="space-y-2">
              <h3 className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{category}</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {categoryPerms.map(perm => (
                  <div
                    key={perm.id}
                    className={`p-4 rounded-xl border transition-all group ${perm.isActive
                      ? 'bg-white dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
                      : 'bg-slate-50 dark:bg-slate-900/30 border-slate-200 dark:border-slate-700 opacity-60'}`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <code className="text-xs font-mono text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-700 px-1.5 py-0.5 rounded">{perm.name}</code>
                          {perm.category && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400 font-medium">{perm.category}</span>
                          )}
                        </div>
                        {perm.description && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5">{perm.description}</p>
                        )}
                      </div>

                      <div className={`p-1 rounded ${perm.isActive ? 'bg-[var(--pro-azure-50)]0/10 text-[var(--pro-azure)]' : 'bg-slate-300 text-slate-500'}`}>
                        {perm.isActive ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-700/50">
                      <button
                        onClick={() => handleToggle(perm)}
                        disabled={!canWrite}
                        className={`text-xs px-2 py-1 rounded transition-colors ${perm.isActive
                          ? 'text-amber-600 hover:text-amber-700 hover:bg-amber-50 dark:bg-amber-500/10'
                          : 'text-[var(--pro-azure)] hover:text-[var(--pro-azure-dark)] hover:bg-[var(--pro-azure-50)] dark:bg-[var(--pro-azure-50)]0/10'}`}
                      >
                        {perm.isActive ? 'Disable' : 'Enable'}
                      </button>
                      <div className="flex gap-1">
                        <button
                          onClick={() => openEdit(perm)}
                          disabled={!canWrite}
                          className="p-1 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300 rounded"
                          title="Edit"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(perm)}
                          disabled={!canWrite}
                          className="p-1 text-slate-500 hover:text-rose-500 dark:text-slate-400 dark:hover:text-rose-400 rounded"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
          {Object.keys(grouped).length === 0 && (
            <div className="text-center py-12">
              <Lock className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm text-slate-500">No permissions defined yet.</p>
              <button
                onClick={() => mutation.mutateAsync({ action: 'seed', data: { companyId } })
                  .then(() => qc.invalidateQueries({ queryKey: ['permissions', companyId] }))
                  .then(() => toast.success('Seeded default permissions'))
                  .catch((e: any) => toast.error(e?.message ?? 'Seed failed'))}
                className="mt-2 text-xs text-[var(--pro-azure)] hover:text-[var(--pro-azure-dark)] font-medium"
              >
                Seed default permissions →
              </button>
            </div>
          )}
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 w-full max-w-md mx-4 p-6" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-4">{editing ? 'Edit' : 'Create'} Permission</h3>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. invoices:approve"
                  className="w-full mt-1 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-300 focus:outline-none focus:border-[var(--pro-azure)]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Description</label>
                <textarea
                  value={form.description}
                  onChange={e => setForm({ ...form, description: e.target.value })}
                  placeholder="What does this permission allow?"
                  rows={3}
                  className="w-full mt-1 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-300 focus:outline-none focus:border-[var(--pro-azure)] resize-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Category</label>
                <select
                  value={form.category}
                  onChange={e => setForm({ ...form, category: e.target.value })}
                  className="w-full mt-1 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-300 focus:outline-none focus:border-[var(--pro-azure)]"
                >
                  {PERMISSION_CATEGORIES.map(cat => (
                    <option key={cat} value={cat}>{cat.charAt(0).toUpperCase() + cat.slice(1)}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex gap-2 mt-5 pt-4 border-t border-slate-200 dark:border-slate-700">
              <button
                onClick={() => { setIsModalOpen(false); setEditing(null); }}
                className="flex-1 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={editing ? handleUpdate : handleCreate}
                disabled={mutation.isPending || !form.name}
                className="flex-1 px-3 py-2 bg-[var(--pro-azure-50)]0 hover:bg-[var(--pro-azure-dark)] disabled:opacity-50 text-white rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
              >
                {mutation.isPending ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                {editing ? 'Update' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function CustomRolesCrudView() {
  const companyId = useCompanyId();
  const qc = useQueryClient();
  const { can } = useRbac();
  const canWrite = can('role_permissions:write') || can('settings:write');

  const { data: roles, isLoading, isError } = useQuery({
    queryKey: ['custom-roles', companyId],
    queryFn: async () => {
      const res = await api.get('/settings/rbac/roles', {
        params: { ...(companyId ? { companyId } : {}) },
      });
      return (res.data?.data ?? res.data ?? []) as DbRole[];
    },
    placeholderData: [],
  });

  const { data: allPerms } = useQuery({
    queryKey: ['permissions', companyId, 'all'],
    queryFn: async () => {
      const res = await api.get('/settings/rbac/permissions', {
        params: { ...(companyId ? { companyId } : {}) },
      });
      return (res.data?.data ?? res.data ?? []) as DbPermission[];
    },
    placeholderData: [],
  });

  const mutation = useMutation({
    mutationFn: async ({ action, id, data }: { action: string; id?: string; data?: any }) => {
      if (action === 'create')
        return api.post('/settings/rbac/roles', data).then(r => r.data?.data ?? r.data);
      if (action === 'update')
        return api.patch(`/settings/rbac/roles/${id}`, data).then(r => r.data?.data ?? r.data);
      if (action === 'toggle')
        return api.patch(`/settings/rbac/roles/${data.roleId}/toggle`, { isActive: data.isActive }).then(r => r.data?.data ?? r.data);
      if (action === 'delete')
        return api.delete(`/settings/rbac/roles/${id}`).then(r => r.data?.data ?? r.data);
      if (action === 'assign')
        return api.put(`/settings/rbac/roles/${id}/permissions`, { permissionIds: data }).then(r => r.data?.data ?? r.data);
      if (action === 'seed')
        return api.post('/settings/rbac/roles/seed', { companyId: data?.companyId }).then(r => r.data?.data ?? r.data);
      return Promise.resolve();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['custom-roles', companyId] });
      qc.invalidateQueries({ queryKey: ['permissions', companyId, 'all'] });
    },
  });

  const [editing, setEditing] = useState<DbRole | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', isActive: true, apiAccess: false });
  const [selectedPerms, setSelectedPerms] = useState<Set<string>>(new Set());
  const [permSearch, setPermSearch] = useState('');

  const activeRoles = useMemo(() => (roles ?? []).filter(r => r.isActive), [roles]);
  const inactiveRoles = useMemo(() => (roles ?? []).filter(r => !r.isActive), [roles]);

  const handleCreate = async () => {
    try {
      await mutation.mutateAsync({ action: 'create', data: form });
      toast.success('Role created');
      setIsModalOpen(false);
      setForm({ name: '', description: '', isActive: true, apiAccess: false });
      if (selectedPerms.size > 0) {
        const roleId = (roles ?? []).find(r => r.name === form.name)?.id;
        if (roleId) await mutation.mutateAsync({ action: 'assign', id: roleId, data: Array.from(selectedPerms) });
      }
      setSelectedPerms(new Set());
    } catch (e: any) { toast.error(e?.message ?? 'Failed to create role'); }
  };

  const handleUpdate = async () => {
    if (!editing) return;
    try {
      await mutation.mutateAsync({ action: 'update', id: editing.id, data: form });
      if (selectedPerms.size > 0) {
        await mutation.mutateAsync({ action: 'assign', id: editing.id, data: Array.from(selectedPerms) });
      }
      toast.success('Role updated');
      setIsModalOpen(false);
      setEditing(null);
      setSelectedPerms(new Set());
    } catch (e: any) { toast.error(e?.message ?? 'Failed to update role'); }
  };

  const handleToggle = async (role: DbRole) => {
    try {
      await mutation.mutateAsync({ action: 'toggle', data: { roleId: role.id, isActive: !role.isActive } });
      toast.success(`Role ${!role.isActive ? 'enabled' : 'disabled'}`);
    } catch (e: any) { toast.error(e?.message ?? 'Failed to toggle role'); }
  };

  const handleDelete = async (role: DbRole) => {
    if (role.isSystem) { toast.error('System roles cannot be deleted'); return; }
    if (!confirm(`Delete role "${role.name}"? This cannot be undone.`)) return;
    try {
      await mutation.mutateAsync({ action: 'delete', id: role.id });
      toast.success('Role deleted');
    } catch (e: any) { toast.error(e?.message ?? 'Failed to delete role'); }
  };

  const handleClone = async (role: DbRole) => {
    try {
      const cloned = await mutation.mutateAsync({
        action: 'create',
        data: {
          name: `${role.name} (Copy)`,
          description: role.description ?? '',
          isActive: true,
          apiAccess: role.apiAccess,
          companyId: role.companyId ?? undefined,
        },
      });
      const newRoleId = cloned?.id ?? (roles ?? []).find(r => r.name === `${role.name} (Copy)`)?.id;
      if (newRoleId && role.permissions?.length) {
        await mutation.mutateAsync({
          action: 'assign',
          id: newRoleId,
          data: role.permissions.map(p => p.id),
        });
      }
      toast.success('Role cloned');
    } catch (e: any) { toast.error(e?.message ?? 'Failed to clone role'); }
  };

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', description: '', isActive: true, apiAccess: false });
    setSelectedPerms(new Set());
    setPermSearch('');
    setIsModalOpen(true);
  };

  const openEdit = (role: DbRole) => {
    setEditing({ ...role });
    setForm({ name: role.name, description: role.description ?? '', isActive: role.isActive, apiAccess: role.apiAccess });
    setSelectedPerms(new Set(role.permissions?.map(p => p.id) ?? []));
    setPermSearch('');
    setIsModalOpen(true);
  };

  const togglePermSelection = (permId: string) => {
    const next = new Set(selectedPerms);
    if (next.has(permId)) next.delete(permId);
    else next.add(permId);
    setSelectedPerms(next);
  };

  const renderRoleCard = (role: DbRole) => {
    const permNames = role.permissions?.map(p => p.name) ?? [];
    return (
      <div
        key={role.id}
        className={`p-4 rounded-xl border transition-all group ${role.isActive
          ? 'bg-white dark:bg-slate-800/50 border-slate-200 dark:border-slate-700'
          : 'bg-slate-50 dark:bg-slate-900/30 border-slate-200 dark:border-slate-700 opacity-60'}`}
      >
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-medium text-slate-900 dark:text-slate-100 text-sm">{role.name}</span>
              {role.isSystem && (
                <span className="px-1.5 py-0.5 text-[8px] font-bold bg-[var(--pro-azure-50)] text-[var(--pro-azure-dark)] rounded uppercase">
                  SYSTEM
                </span>
              )}
              {!role.isActive && (
                <span className="px-1.5 py-0.5 text-[8px] font-bold bg-rose-100 dark:bg-rose-900 text-rose-700 dark:text-rose-300 rounded">
                  DISABLED
                </span>
              )}
              {role.apiAccess && (
                <span className="px-1.5 py-0.5 text-[8px] font-bold bg-violet-100 dark:bg-violet-900 text-violet-700 dark:text-violet-300 rounded">
                  API
                </span>
              )}
            </div>
            {role.description && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{role.description}</p>
            )}
            <p className="text-[10px] text-slate-400 mt-1">{role.customUsersCount ?? 0} users assigned</p>
          </div>

          <div className={`p-1 rounded ${role.isActive ? 'bg-[var(--pro-azure-50)]0/10 text-[var(--pro-azure)]' : 'bg-slate-300 text-slate-500'}`}>
            {role.isActive ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
          </div>
        </div>

        {permNames.length > 0 && (
          <div className="mb-3">
            <div className="flex flex-wrap gap-1">
              {permNames.slice(0, 6).map(name => (
                <span key={name} className="text-[9px] font-mono px-1.5 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300 rounded">
                  {name}
                </span>
              ))}
              {permNames.length > 6 && (
                <span className="text-[9px] font-mono px-1.5 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300 rounded">
                  +{permNames.length - 6} more
                </span>
              )}
            </div>
          </div>
        )}
        {permNames.length === 0 && (
          <p className="text-[10px] text-slate-400 dark:text-slate-500 mb-3">No permissions assigned</p>
        )}

        <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-700/50">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {permNames.length} of {allPerms?.length ?? 0} permissions
          </div>
          <div className="flex gap-1">
            <button
              onClick={() => handleToggle(role)}
              disabled={!canWrite || role.isSystem}
              className={`text-xs px-2 py-1 rounded transition-colors ${role.isActive
                ? 'text-amber-600 hover:text-amber-700 hover:bg-amber-50 dark:bg-amber-500/10'
                : 'text-[var(--pro-azure)] hover:text-[var(--pro-azure-dark)] hover:bg-[var(--pro-azure-50)] dark:bg-[var(--pro-azure-50)]0/10'}`}
              title={role.isSystem ? 'Cannot toggle system role' : ''}
            >
              {role.isActive ? 'Disable' : 'Enable'}
            </button>
            <button
              onClick={() => openEdit(role)}
              disabled={!canWrite}
              className="p-1 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300 rounded"
              title="Edit"
            >
              <Edit className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => handleClone(role)}
              disabled={!canWrite}
              className="p-1 text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300 rounded"
              title="Clone role"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => handleDelete(role)}
              disabled={!canWrite || role.isSystem}
              className={`p-1 rounded ${role.isSystem ? 'opacity-30 cursor-not-allowed' : 'text-slate-500 hover:text-rose-500 dark:text-slate-400 dark:hover:text-rose-400'}`}
              title={role.isSystem ? 'Cannot delete system role' : 'Delete'}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">Custom Database Roles</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Create and manage company-specific roles with granular permission assignments.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => mutation.mutateAsync({ action: 'seed', data: { companyId } })
              .then(() => qc.invalidateQueries({ queryKey: ['custom-roles', companyId] }))
              .then(() => toast.success('Seeded default roles'))
              .catch((e: any) => toast.error(e?.message ?? 'Seed failed'))}
            disabled={!canWrite || mutation.isPending}
            className="ovds-btn-secondary flex items-center gap-1.5 text-xs"
          >
            <RefreshCw className="w-3 h-3" /> Seed Defaults
          </button>
          <button
            onClick={openCreate}
            disabled={!canWrite}
            className="ovds-btn-primary flex items-center gap-1.5 text-xs"
          >
            <Plus className="w-3 h-3" /> Add Role
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3].map(i => <div key={i} className="h-24 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />)}
        </div>
      ) : isError ? (
        <div className="text-center py-8 text-slate-500">Failed to load roles.</div>
      ) : (
        <>
          {activeRoles.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">Active Roles ({activeRoles.length})</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {activeRoles.map(renderRoleCard)}
              </div>
            </div>
          )}
          {inactiveRoles.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3 text-slate-400">Disabled Roles ({inactiveRoles.length})</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {inactiveRoles.map(renderRoleCard)}
              </div>
            </div>
          )}
          {roles?.length === 0 && (
            <div className="text-center py-12">
              <Users className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm text-slate-500">No custom roles defined yet.</p>
              <button
                onClick={() => mutation.mutateAsync({ action: 'seed', data: { companyId } })
                  .then(() => qc.invalidateQueries({ queryKey: ['custom-roles', companyId] }))
                  .then(() => toast.success('Seeded default roles'))
                  .catch((e: any) => toast.error(e?.message ?? 'Seed failed'))}
                className="mt-2 text-xs text-[var(--pro-azure)] hover:text-[var(--pro-azure-dark)] font-medium"
              >
                Seed default roles →
              </button>
            </div>
          )}
        </>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50" onClick={e => e.target === e.currentTarget && (setIsModalOpen(false), setEditing(null))}>
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 w-full max-w-2xl mx-4 p-6" onClick={e => e.stopPropagation()}>
             <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mb-4">{editing ? 'Edit' : 'Create'} Role</h3>
             <div className="space-y-3">
               <div>
                 <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Role Template</label>
                 <div className="mt-1 flex flex-wrap gap-2">
                   {ROLE_TEMPLATES.map(t => (
                     <button
                       key={t.role}
                       type="button"
                       onClick={() => {
                         const tpl = applyTemplate(t.role);
                         setSelectedPerms(tpl);
                         if (!editing) {
                           setForm(f => ({
                             ...f,
                             name: t.label,
                             description: ROLE_METADATA[t.role]?.description ?? f.description,
                           }));
                         }
                         toast.success(`Applied ${t.label} template`);
                       }}
                       className="text-[11px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-[var(--pro-azure)] hover:text-[var(--pro-azure-dark)] transition-all"
                     >
                       {t.label}
                     </button>
                   ))}
                 </div>
               </div>
               <div>
                 <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Role Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Finance Manager"
                  className="w-full mt-1 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-300 focus:outline-none focus:border-[var(--pro-azure)]"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Description</label>
                <textarea
                  value={form.description}
                  onChange={e => setForm({ ...form, description: e.target.value })}
                  placeholder="What can this role do?"
                  rows={2}
                  className="w-full mt-1 px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-700 dark:text-slate-300 focus:outline-none focus:border-[var(--pro-azure)] resize-none"
                />
              </div>
              <div className="flex items-center gap-2 mt-2">
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.apiAccess}
                    onChange={e => setForm({ ...form, apiAccess: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-[var(--pro-azure)]/20 dark:peer-focus:ring-[var(--pro-azure-light)]/20 rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-gray-600 peer-checked:bg-[var(--pro-azure)]"></div>
                </label>
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">API Access</span>
                <span className="text-[10px] text-slate-400">Allow programmatic token / basic auth</span>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Permissions ({selectedPerms.size} selected)
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedPerms(new Set(allPerms?.map(p => p.id) ?? []))}
                    className="text-[10px] text-[var(--pro-azure)] hover:text-[var(--pro-azure-dark)] font-medium"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPerms(new Set())}
                    className="text-[10px] text-slate-500 hover:text-slate-700 font-medium"
                  >
                    Deselect All
                  </button>
                </div>
                <div className="mt-1 relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={permSearch}
                    onChange={e => setPermSearch(e.target.value)}
                    placeholder="Filter permissions…"
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-300 focus:outline-none focus:border-[var(--pro-azure)]"
                  />
                </div>
                {allPerms && allPerms.length > 0 ? (
                  <div className="mt-1.5 max-h-48 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-lg p-2 space-y-1">
                    {allPerms.filter(p => p.name.toLowerCase().includes(permSearch.toLowerCase()) || (p.category ?? '').toLowerCase().includes(permSearch.toLowerCase())).map(perm => {
                      const isSelected = selectedPerms.has(perm.id);
                      const isDisabled = selectedPerms.size >= 0 ? false : !isSelected;
                      return (
                        <label key={perm.id} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            disabled={isDisabled || !perm.isActive}
                            onChange={() => togglePermSelection(perm.id)}
                            className="rounded border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 text-[var(--pro-azure)]"
                          />
                          <code className="text-xs font-mono text-slate-600 dark:text-slate-300">{perm.name}</code>
                          {perm.category && (
                            <span className="text-[9px] px-1 py-0.5 bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400 rounded">{perm.category}</span>
                          )}
                          {!perm.isActive && <span className="text-[8px] text-rose-500 font-bold">INACTIVE PERM</span>}
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 mt-1">No permissions available. Seed permissions first.</p>
                )}
              </div>
            </div>

            <div className="flex gap-2 mt-5 pt-4 border-t border-slate-200 dark:border-slate-700">
              <button
                onClick={() => { setIsModalOpen(false); setEditing(null); setSelectedPerms(new Set()); }}
                className="flex-1 px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={editing ? handleUpdate : handleCreate}
                disabled={mutation.isPending || !form.name}
                className="flex-1 px-3 py-2 bg-[var(--pro-azure-50)]0 hover:bg-[var(--pro-azure-dark)] disabled:opacity-50 text-white rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
              >
                {mutation.isPending ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
                {editing ? 'Update' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// -----------------------------------------------------------------------------
// Main Page Component
// -----------------------------------------------------------------------------

