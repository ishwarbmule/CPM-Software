import type { PrismaClient } from "@prisma/client";

/**
 * ONE-WAY PROJECT MIRROR (GST firm -> non-GST firm).
 *
 * When a project is created in a GST firm it is automatically reflected in the
 * firm's non-GST counterpart: project details, tasks and material requests all
 * appear the same, EXCEPT every monetary field (contract value) and every
 * GST field (client GSTIN/PAN) which are stripped.
 *
 * Direction rule: GST -> non-GST only. Projects created in (or mirrored into)
 * the non-GST firm are never reflected back into GST firms.
 *
 * The sync is idempotent: every call re-reads the source project and upserts
 * its mirror + mirrored tasks + mirrored material requests. Safe to call after
 * any create/update event on the source side.
 *
 * NOTE: the core function takes the Prisma client as a parameter so the seed
 * script (plain bun, no "@" alias resolution) can reuse it with its own client.
 */
export async function syncProjectMirrorWith(prisma: PrismaClient, sourceProjectId: string): Promise<string | null> {
  const src = await prisma.project.findUnique({
    where: { id: sourceProjectId },
    include: {
      tasks: { orderBy: { createdAt: "asc" } },
      materialRequests: { orderBy: { createdAt: "asc" } },
      firm: { select: { taxType: true } },
    },
  });

  // Only projects that live in a GST firm and are NOT themselves mirrors.
  if (!src || src.isMirror || src.firm.taxType !== "GST") return null;

  // The mirror target: the firm's non-GST counterpart (taxType != GST).
  const target = await prisma.firm.findFirst({
    where: { taxType: { not: "GST" }, id: { not: src.firmId } },
    orderBy: { createdAt: "asc" },
  });
  if (!target) return null;

  // Placeholder author inside the target firm for mirrored rows
  // (mirrored data is system-generated, not created by a real user there).
  const targetAuthor =
    (await prisma.user.findFirst({
      where: { firmId: target.id, role: "CEO", active: true },
      orderBy: { createdAt: "asc" },
    })) ??
    (await prisma.user.findFirst({
      where: { firmId: target.id, active: true },
      orderBy: { createdAt: "asc" },
    }));
  if (!targetAuthor) return null;

  // ---- Project (strip monetary + GST fields) ----
  const projectMirrorData = {
    firmId: target.id,
    name: src.name,
    code: src.code,
    category: src.category,
    clientName: src.clientName,
    clientType: src.clientType,
    // clientGstin / clientPan intentionally NOT copied (GST data)
    contactPerson: src.contactPerson,
    contactPhone: src.contactPhone,
    contractValue: 0, // monetary field stripped on the non-GST copy
    startDate: src.startDate,
    endDate: src.endDate,
    siteAddress: src.siteAddress,
    siteLat: src.siteLat,
    siteLng: src.siteLng,
    status: src.status,
    description: src.description,
    logoUrl: src.logoUrl,
    createdById: targetAuthor.id,
    isMirror: true,
    mirrorOfId: src.id,
  } as const;

  const existingProject = await prisma.project.findFirst({ where: { mirrorOfId: src.id, firmId: target.id } });
  const mirror = existingProject
    ? await prisma.project.update({
        where: { id: existingProject.id },
        data: {
          name: projectMirrorData.name,
          code: projectMirrorData.code,
          category: projectMirrorData.category,
          clientName: projectMirrorData.clientName,
          clientType: projectMirrorData.clientType,
          contactPerson: projectMirrorData.contactPerson,
          contactPhone: projectMirrorData.contactPhone,
          startDate: projectMirrorData.startDate,
          endDate: projectMirrorData.endDate,
          siteAddress: projectMirrorData.siteAddress,
          siteLat: projectMirrorData.siteLat,
          siteLng: projectMirrorData.siteLng,
          status: projectMirrorData.status,
          description: projectMirrorData.description,
          logoUrl: projectMirrorData.logoUrl,
        },
      })
    : await prisma.project.create({ data: { ...projectMirrorData } });

  // ---- Tasks (title / description / priority / deadline / status - no money, no assignees) ----
  const srcTasks = src.tasks.filter((tk) => !tk.mirrorOfId);
  for (const tk of srcTasks) {
    const existing = await prisma.task.findFirst({ where: { mirrorOfId: tk.id, firmId: target.id } });
    if (existing) {
      await prisma.task.update({
        where: { id: existing.id },
        data: {
          title: tk.title,
          description: tk.description,
          priority: tk.priority,
          deadline: tk.deadline,
          status: tk.status,
          photoProofRequired: tk.photoProofRequired,
        },
      });
    } else {
      await prisma.task.create({
        data: {
          firmId: target.id,
          projectId: mirror.id,
          title: tk.title,
          description: tk.description,
          priority: tk.priority,
          deadline: tk.deadline,
          status: tk.status,
          photoProofRequired: tk.photoProofRequired,
          createdById: targetAuthor.id,
          mirrorOfId: tk.id,
        },
      });
    }
  }
  // Remove mirrored tasks whose source task no longer exists.
  const keepTaskIds = srcTasks.map((tk) => tk.id);
  const staleMirrorTasks = await prisma.task.findMany({
    where: { firmId: target.id, projectId: mirror.id, mirrorOfId: { not: null } },
    select: { id: true, mirrorOfId: true },
  });
  for (const mt of staleMirrorTasks) {
    if (mt.mirrorOfId && !keepTaskIds.includes(mt.mirrorOfId)) {
      await prisma.task.delete({ where: { id: mt.id } });
    }
  }

  // ---- Material requests (name / qty / unit / urgency / status - no rates, no vendor linkage) ----
  const srcRequests = src.materialRequests.filter((r) => !r.mirrorOfId);
  for (const r of srcRequests) {
    const existing = await prisma.materialRequest.findFirst({ where: { mirrorOfId: r.id, firmId: target.id } });
    if (existing) {
      await prisma.materialRequest.update({
        where: { id: existing.id },
        data: {
          materialName: r.materialName,
          qty: r.qty,
          unit: r.unit,
          urgency: r.urgency,
          neededBy: r.neededBy,
          remark: r.remark,
          status: r.status,
          approvedQty: r.approvedQty,
          receivedQty: r.receivedQty,
          receivedAt: r.receivedAt,
        },
      });
    } else {
      await prisma.materialRequest.create({
        data: {
          firmId: target.id,
          projectId: mirror.id,
          requestedById: targetAuthor.id,
          materialName: r.materialName,
          qty: r.qty,
          unit: r.unit,
          urgency: r.urgency,
          neededBy: r.neededBy,
          remark: r.remark,
          status: r.status,
          approvedQty: r.approvedQty,
          receivedQty: r.receivedQty,
          receivedAt: r.receivedAt,
          mirrorOfId: r.id,
        },
      });
    }
  }
  const keepRequestIds = srcRequests.map((r) => r.id);
  const staleMirrorRequests = await prisma.materialRequest.findMany({
    where: { firmId: target.id, projectId: mirror.id, mirrorOfId: { not: null } },
    select: { id: true, mirrorOfId: true },
  });
  for (const mr of staleMirrorRequests) {
    if (mr.mirrorOfId && !keepRequestIds.includes(mr.mirrorOfId)) {
      await prisma.materialRequest.delete({ where: { id: mr.id } });
    }
  }

  return mirror.id;
}


/** App-runtime binding: resolves the shared Prisma client lazily (Next.js "@" alias). */
export async function syncProjectMirror(sourceProjectId: string): Promise<string | null> {
  const { db } = await import("@/lib/db");
  return syncProjectMirrorWith(db, sourceProjectId);
}

/** Returns true when the given project is a read-only mirror inside a non-GST firm. */
export async function isMirrorProject(projectId: string): Promise<boolean> {
  const { db } = await import("@/lib/db");
  return isMirrorProjectWith(db, projectId);
}

export async function isMirrorProjectWith(prisma: PrismaClient, projectId: string): Promise<boolean> {
  const p = await prisma.project.findUnique({ where: { id: projectId }, select: { isMirror: true } });
  return p?.isMirror ?? false;
}
