import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { recordUserLog } from "@/lib/user-log";
import { LeaveStatus, LeaveType } from "@prisma/client";

/**
 * PATCH /api/leave-requests/[id]/review (ADMIN only)
 * Menyetujui (APPROVED) atau menolak (REJECTED) pengajuan izin non-sakit.
 * Izin SICK (RECORDED) tidak memerlukan persetujuan/penolakan.
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await auth();

  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden: Admin access required." }, { status: 403 });
  }

  let body: { action?: unknown; note?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid." }, { status: 400 });
  }

  const action = typeof body.action === "string" ? body.action.trim().toUpperCase() : "";
  if (action !== "APPROVED" && action !== "REJECTED") {
    return NextResponse.json(
      { error: "Action harus APPROVED atau REJECTED." },
      { status: 400 }
    );
  }

  const existing = await prisma.leaveRequest.findUnique({
    where: { id },
    include: { user: { select: { name: true } } },
  });

  if (!existing) {
    return NextResponse.json({ error: "Pengajuan izin tidak ditemukan." }, { status: 404 });
  }

  if (existing.type === LeaveType.SICK || existing.status === LeaveStatus.RECORDED) {
    return NextResponse.json(
      { error: "Izin sakit tercatat otomatis dan tidak memerlukan persetujuan atau penolakan." },
      { status: 400 }
    );
  }

  const note = typeof body.note === "string" && body.note.trim() ? body.note.trim() : null;

  const updated = await prisma.leaveRequest.update({
    where: { id },
    data: {
      status: action as LeaveStatus,
      reviewNote: note,
      reviewedAt: new Date(),
      reviewedById: session.user.id,
    },
    include: {
      user: { select: { id: true, name: true, email: true, department: true } },
      reviewedBy: { select: { id: true, name: true } },
    },
  });

  await recordUserLog({
    userId: session.user.id,
    action: "REVIEW_LEAVE_REQUEST",
    description: `${action === "APPROVED" ? "Menyetujui" : "Menolak"} pengajuan izin milik ${existing.user.name}${note ? ` — Catatan: "${note}"` : ""}`,
  });

  return NextResponse.json({
    message: `Pengajuan izin berhasil ${action === "APPROVED" ? "disetujui" : "ditolak"}.`,
    data: updated,
  });
}
