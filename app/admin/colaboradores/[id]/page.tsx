import { collaboratorVisibility, collaboratorVisibilityLabels } from "@/lib/collaborator-visibility";
import Image from "next/image";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { updateCollaborator, deleteCollaborator } from "../actions";
import { createParticipant, updateParticipant, deleteParticipant } from "../participant-actions";
import { DeleteButton } from "@/components/admin/delete-button";
import { SubmitButton } from "@/components/admin/submit-button";
import { getCollaboratorTypes } from "@/lib/collaborator-types";
import { ParticipantsPanel } from "@/components/admin/participants-panel";
import { CollaboratorLogoField } from "@/components/admin/collaborator-logo-field";
import { isManagedBlob } from "@/lib/managed-blob";

export const dynamic = "force-dynamic";

export default async function EditCollaboratorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [collaborator, types] = await Promise.all([
    prisma.collaborator.findUnique({ where: { id }, include: { participants: { orderBy: { order: "asc" } } } }),
    getCollaboratorTypes(),
  ]);
  if (!collaborator) notFound();

  const action = updateCollaborator.bind(null, collaborator.id);
  const removeAction = deleteCollaborator.bind(null, collaborator.id);

  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="font-display text-2xl">Editar colaborador</h1>
        <DeleteButton
          action={removeAction}
          confirmText={`¿Borrar a "${collaborator.name}"? Los proyectos que lo mencionan quedan sin colaborador asignado.`}
        />
      </div>

      {collaborator.logoUrl && (
        <Image
          src={collaborator.logoUrl}
          alt={collaborator.name}
          width={64}
          height={64}
          className="mb-4 rounded-full object-cover"
        />
      )}

      <form action={action} className="space-y-4">
        <div>
          <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">Nombre</label>
          <input
            name="name"
            required
            defaultValue={collaborator.name}
            className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2"
          />
        </div>

        <div>
          <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">Tipo</label>
          <select
            name="type"
            defaultValue={collaborator.type}
            className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2"
          >
            {types.map((t) => (
              <option key={t.id} value={t.slug}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <label className="block">
          <span className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">Visibilidad en el portfolio</span>
          <select name="portfolioVisibility" defaultValue={collaboratorVisibility(collaborator.portfolioVisibility)} className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2">
            {Object.entries(collaboratorVisibilityLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>

        <div>
          <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">Instagram (URL)</label>
          <input
            name="instagram"
            defaultValue={collaborator.instagram ?? ""}
            className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2"
          />
        </div>

        <div>
          <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">Website</label>
          <input
            name="website"
            defaultValue={collaborator.website ?? ""}
            className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2"
          />
        </div>

        <CollaboratorLogoField currentLogo={collaborator.logoUrl ?? undefined}
          canReframe={!!collaborator.logoUrl && isManagedBlob(collaborator.logoUrl)} />

        <SubmitButton>Guardar cambios</SubmitButton>
      </form>

      <div className="mt-10">
        <h2 className="mb-3 font-display text-xl">Participantes (opcional)</h2>
        <ParticipantsPanel
          collaboratorId={collaborator.id}
          participants={collaborator.participants}
          createAction={createParticipant}
          updateAction={updateParticipant}
          deleteAction={deleteParticipant}
        />
      </div>
    </div>
  );
}
