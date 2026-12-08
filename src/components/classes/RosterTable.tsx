"use client";

import React, { useMemo, useRef, useState } from "react";
import { Search, UserMinus } from "lucide-react";
import type { ClassMember, UserRole } from "@/types";
import { useClassPulse } from "@/context/ClassPulseContext";
import { RoleBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

export function RosterTable({ isAdminView = false }: { isAdminView?: boolean }) {
  const {
    activeClass,
    activeMembers,
    currentUser,
    updateMemberRole,
    removeMember,
    pushToast,
  } = useClassPulse();

  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | UserRole>("ALL");
  const [memberToRemove, setMemberToRemove] = useState<ClassMember | null>(null);
  const [pendingRoleChange, setPendingRoleChange] = useState<{
    member: ClassMember;
    nextRole: UserRole;
  } | null>(null);
  const cancelRemoveRef = useRef<HTMLButtonElement>(null);
  const cancelRoleRef = useRef<HTMLButtonElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeMembers.filter((m) => {
      if (roleFilter !== "ALL" && m.role !== roleFilter) return false;
      if (q) {
        const hay = isAdminView
          ? `${m.name} ${m.email}`.toLowerCase()
          : m.name.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeMembers, query, roleFilter, isAdminView]);

  const handleConfirmRemove = async () => {
    if (!memberToRemove) return;
    const res = await removeMember(activeClass.id, memberToRemove.userId);
    if (!res.ok && res.error) {
      pushToast({
        title: "Cannot remove member",
        description: res.error,
        variant: "error",
      });
    }
    setMemberToRemove(null);
  };

  const handleConfirmRoleChange = async () => {
    if (!pendingRoleChange) return;
    const result = await updateMemberRole(
      activeClass.id,
      pendingRoleChange.member.userId,
      pendingRoleChange.nextRole
    );
    if (result === false) return;
    setPendingRoleChange(null);
  };

  return (
    <section className="bg-surface border border-outline rounded-md overflow-hidden">
      <div className="px-5 py-4 border-b border-outline flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-title-md text-on-surface">
            Class roster ({activeMembers.length})
          </h2>
          <p className="text-body-sm text-on-surface-muted">
            {isAdminView
              ? "Promote CR/GR representatives or remove members."
              : "Read-only member list for class representatives. Private emails are hidden."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div className="relative min-w-0 flex-1 sm:w-48">
            <Search
              className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search roster..."
              aria-label="Search roster"
              className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-sm bg-surface text-on-surface border border-outline-control text-body-sm focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as "ALL" | UserRole)}
            className="min-h-[44px] px-3 py-2 rounded-sm bg-surface text-on-surface border border-outline-control text-body-sm focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
          >
            <option value="ALL">All roles</option>
            <option value="admin">Admin</option>
            <option value="cr">CR</option>
            <option value="gr">GR</option>
            <option value="student">Student</option>
          </select>
        </div>
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-outline bg-surface-container text-label-md text-on-surface-muted">
              <th className="py-3 px-5 font-medium">Member</th>
              <th className="py-3 px-4 font-medium">Role</th>
              {isAdminView && (
                <th className="py-3 px-5 font-medium text-right">Actions</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-outline text-body-md">
            {filtered.map((member) => {
              const isSelf = member.userId === currentUser.id;
              return (
                <tr key={member.id} className="hover:bg-surface-canvas/60">
                  <td className="py-3.5 px-5">
                    <div className="flex flex-col">
                      <span className="text-label-lg text-on-surface">
                        {member.name}
                        {isSelf && (
                          <span className="ml-1.5 text-label-sm text-primary">
                            (You)
                          </span>
                        )}
                      </span>
                      {isAdminView && (
                        <span className="text-body-sm text-on-surface-muted">
                          {member.email}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3.5 px-4">
                    {isAdminView ? (
                      <select
                        aria-label={`Role for ${member.name}`}
                        disabled={activeClass.status === "archived"}
                        value={member.role}
                        onChange={(e) => {
                          const nextRole = e.target.value as UserRole;
                          if (nextRole !== member.role) {
                            setPendingRoleChange({ member, nextRole });
                          }
                        }}
                        className="min-h-[44px] px-3 py-1.5 rounded-sm bg-surface border border-outline-control text-body-sm focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                      >
                        <option value="admin">Admin</option>
                        <option value="cr">CR</option>
                        <option value="gr">GR</option>
                        <option value="student">Student</option>
                      </select>
                    ) : (
                      <RoleBadge role={member.role} />
                    )}
                  </td>
                  {isAdminView && (
                    <td className="py-3.5 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => setMemberToRemove(member)}
                        disabled={activeClass.status === "archived"}
                        className="min-h-[44px] px-3.5 py-1.5 rounded-sm text-status-cancelled-text hover:bg-status-cancelled-bg border border-transparent hover:border-status-cancelled-border text-label-md inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <UserMinus className="w-4 h-4" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Stacked Cards */}
      <div className="md:hidden divide-y divide-outline">
        {filtered.map((member) => {
          const isSelf = member.userId === currentUser.id;
          return (
            <div key={member.id} className="p-4 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-label-lg text-on-surface [overflow-wrap:anywhere]">
                    {member.name}
                    {isSelf && (
                      <span className="ml-1.5 text-label-sm text-primary">
                        (You)
                      </span>
                    )}
                  </p>
                  {isAdminView && (
                    <p className="text-body-sm text-on-surface-muted [overflow-wrap:anywhere]">
                      {member.email}
                    </p>
                  )}
                </div>
                <RoleBadge role={member.role} />
              </div>

              {isAdminView && (
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <select
                    aria-label={`Role for ${member.name}`}
                    disabled={activeClass.status === "archived"}
                    value={member.role}
                    onChange={(e) => {
                      const nextRole = e.target.value as UserRole;
                      if (nextRole !== member.role) {
                        setPendingRoleChange({ member, nextRole });
                      }
                    }}
                    className="min-h-[44px] min-w-0 px-3 py-2 rounded-sm bg-surface border border-outline-control text-body-sm flex-1 focus:border-primary focus:ring-2 focus:ring-primary/20"
                  >
                    <option value="admin">Admin</option>
                    <option value="cr">CR</option>
                    <option value="gr">GR</option>
                    <option value="student">Student</option>
                  </select>
                  <Button
                    variant="danger"
                    onClick={() => setMemberToRemove(member)}
                    disabled={activeClass.status === "archived"}
                  >
                    Remove
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="p-6 text-center text-body-sm text-on-surface-muted">
          No members match your filter.
        </div>
      )}

      {/* Role Change Confirmation Modal */}
      <Modal
        open={Boolean(pendingRoleChange)}
        onClose={() => setPendingRoleChange(null)}
        variant="modal"
        maxWidthClass="max-w-sm"
        title="Change member role?"
        initialFocusRef={cancelRoleRef}
      >
        <div className="p-5 flex flex-col gap-4">
          <p className="text-body-sm text-on-surface-muted">
            Change <strong>{pendingRoleChange?.member.name}</strong>&apos;s role in{" "}
            {activeClass.name} from{" "}
            <strong>
              {pendingRoleChange?.member.role === "cr" ||
              pendingRoleChange?.member.role === "gr"
                ? pendingRoleChange.member.role.toUpperCase()
                : pendingRoleChange?.member.role}
            </strong>{" "}
            to{" "}
            <strong>
              {pendingRoleChange?.nextRole === "cr" ||
              pendingRoleChange?.nextRole === "gr"
                ? pendingRoleChange.nextRole.toUpperCase()
                : pendingRoleChange?.nextRole}
            </strong>
            ? Permissions update immediately.
          </p>
          <div className="flex flex-col gap-2">
            <Button onClick={handleConfirmRoleChange}>Confirm role change</Button>
            <Button
              ref={cancelRoleRef}
              variant="secondary"
              onClick={() => setPendingRoleChange(null)}
            >
              Cancel
            </Button>
          </div>
        </div>
      </Modal>

      {/* Remove Member Confirmation Modal */}
      <Modal
        open={Boolean(memberToRemove)}
        onClose={() => setMemberToRemove(null)}
        variant="modal"
        maxWidthClass="max-w-sm"
        title="Remove member?"
        initialFocusRef={cancelRemoveRef}
      >
        <div className="p-5 flex flex-col gap-4">
          <p className="text-body-sm text-on-surface-muted">
            Remove <strong>{memberToRemove?.name}</strong> from{" "}
            {activeClass.name}? They will lose access to this class feed on next
            sync.
          </p>
          <div className="flex flex-col gap-2">
            <Button variant="danger" onClick={handleConfirmRemove}>
              Remove member
            </Button>
            <Button
              ref={cancelRemoveRef}
              variant="secondary"
              onClick={() => setMemberToRemove(null)}
            >
              Cancel
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}
