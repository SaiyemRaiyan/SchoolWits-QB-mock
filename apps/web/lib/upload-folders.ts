/* =====================================================================
   Paper folders from what the admin picked or dropped: one folder per
   paper, holding its questions .tex, answers .tex and question paper PDF.
   A parent folder of many paper folders works too; each folder with a
   .tex in it becomes one upload.
   ===================================================================== */
import { subjectForCode } from "@/config/subjects";

export type PickedFile = { file: File; path: string };
export type PaperFolder = { folder: string; files: File[]; code: string; subject: string };

const WANTED = /\.(tex|pdf)$/i;

/** Groups files by the folder they sit in. Files outside .tex / .pdf are ignored. */
export function groupFolders(picked: PickedFile[]): PaperFolder[] {
  const groups = new Map<string, File[]>();
  for (const { file, path } of picked) {
    if (!WANTED.test(file.name) || file.name.startsWith(".")) continue;
    const parts = path.split("/").filter(Boolean);
    const folder = parts.length > 1 ? parts.slice(0, -1).join("/") : "(no folder)";
    groups.set(folder, [...(groups.get(folder) ?? []), file]);
  }
  return [...groups]
    .filter(([, files]) => files.some((f) => /\.tex$/i.test(f.name)))
    .map(([folder, files]) => {
      // The syllabus code leads Cambridge names: "4037 S16QP12", 4037_s16_qp_12.tex.
      const code = /(?:^|[^0-9])(\d{4})(?=[^0-9]|$)/.exec(`${folder.split("/").pop()} ${files.map((f) => f.name).join(" ")}`)?.[1] ?? "";
      return { folder, files, code, subject: subjectForCode(code) };
    })
    .sort((a, b) => a.folder.localeCompare(b.folder, undefined, { numeric: true }));
}

/** From <input webkitdirectory>: each file knows its path. */
export function fromInput(list: FileList): PickedFile[] {
  return Array.from(list).map((file) => ({ file, path: file.webkitRelativePath || file.name }));
}

/** From a drop: folders are walked, however deep. */
export async function fromDrop(data: DataTransfer): Promise<PickedFile[]> {
  const entries = Array.from(data.items)
    .map((item) => item.webkitGetAsEntry?.())
    .filter((e): e is FileSystemEntry => Boolean(e));
  if (!entries.length) return fromInput(data.files);
  const out: PickedFile[] = [];
  const walk = async (entry: FileSystemEntry, prefix: string): Promise<void> => {
    if (entry.isFile) {
      const file = await new Promise<File>((ok, fail) => (entry as FileSystemFileEntry).file(ok, fail));
      out.push({ file, path: `${prefix}${file.name}` });
      return;
    }
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    // readEntries answers in batches; an empty batch is the end.
    for (;;) {
      const batch = await new Promise<FileSystemEntry[]>((ok, fail) => reader.readEntries(ok, fail));
      if (!batch.length) break;
      for (const child of batch) await walk(child, `${prefix}${entry.name}/`);
    }
  };
  for (const entry of entries) await walk(entry, "");
  return out;
}
