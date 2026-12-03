import {
  GetClassroomContentResponse,
  SaveClassroomContentBody,
  SaveClassroomContentResponse,
} from "@workspace/api-zod";
import { classroomContentTable, db } from "@workspace/db";
import { eq } from "drizzle-orm";
import { Router, type IRouter, type Request, type Response } from "express";
import { getUserId, isAdmin } from "../lib/auth";

const router: IRouter = Router();
const contentId = 1;

async function requireAdmin(req: Request, res: Response): Promise<boolean> {
  if (!getUserId(req)) {
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }
  if (!(await isAdmin(req))) {
    res.status(403).json({ error: "Admin access required" });
    return false;
  }
  return true;
}

router.get("/classroom-content", async (req: Request, res: Response): Promise<void> => {
  if (!getUserId(req)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const [content] = await db.select().from(classroomContentTable)
    .where(eq(classroomContentTable.id, contentId))
    .limit(1);

  res.json(GetClassroomContentResponse.parse({
    id: contentId,
    presets: content?.presets ?? [],
    updatedAt: content?.updatedAt ?? null,
  }));
});

router.put("/admin/classroom-content", async (req: Request, res: Response): Promise<void> => {
  if (!(await requireAdmin(req, res))) return;

  const parsed = SaveClassroomContentBody.safeParse(req.body);
  if (!parsed.success || parsed.data.presets.some((preset) => !preset.title.trim())) {
    res.status(400).json({ error: "지문 제목과 내용을 확인해 주세요." });
    return;
  }

  const presets = parsed.data.presets.map((preset) => ({
    title: preset.title.trim(),
    text: preset.text,
    gloss: preset.gloss,
  }));
  const [saved] = await db.insert(classroomContentTable)
    .values({ id: contentId, presets })
    .onConflictDoUpdate({
      target: classroomContentTable.id,
      set: { presets, updatedAt: new Date() },
    })
    .returning();

  res.json(SaveClassroomContentResponse.parse(saved));
});

export default router;
