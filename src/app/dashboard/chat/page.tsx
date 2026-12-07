import { db } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import { ROLES, ROLE_LABEL, RoleName, hasGlobalScope } from '@/lib/roles';
import { dmChannel } from '@/lib/chat';
import ChatBox, { Channel } from '@/components/ChatBox';

export default async function ChatPage() {
  const s = await requireSession();
  const [units, users] = await Promise.all([
    db.branch.findMany({
      where: hasGlobalScope(s) ? undefined : { id: s.branchId ?? '-' },
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    }),
    db.user.findMany({ where: { id: { not: s.id } }, include: { branch: true } }),
  ]);
  users.sort((a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role) || a.name.localeCompare(b.name));

  const channels: Channel[] = [
    { id: 'all', label: '# Semua karyawan', group: 'Grup' },
    ...units.map((u) => ({ id: `unit:${u.id}`, label: `# ${u.name}`, group: 'Grup' })),
    ...users.map((u) => ({
      id: dmChannel(s.id, u.id),
      label: `${u.name} · ${ROLE_LABEL[u.role as RoleName]}${u.branch ? ` (${u.branch.code})` : ''}`,
      group: 'Pesan langsung',
    })),
  ];

  return (
    <div className="space-y-3">
      <div>
        <h1 className="text-xl font-bold">Chat</h1>
        <p className="text-sm text-stone-500">Obrolan internal untuk semua jabatan: grup semua karyawan, grup per unit, dan pesan langsung.</p>
      </div>
      <ChatBox channels={channels} meId={s.id} isAdmin={s.role === 'ADMIN'} initial="all" />
    </div>
  );
}
