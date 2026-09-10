import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { readFile } from "@tauri-apps/plugin-fs";

// Pick a document via native Tauri dialog — returns path and File-like info
// Any path the user picks defines the fs scope dynamically
export async function pickDocumentViaDialog(): Promise<{ path: string; name: string; dir: string } | null> {
  const selected = await open({
    multiple: false,
    filters: [
      {
        name: "Documents",
        extensions: ["txt", "pdf", "docx"],
      },
    ],
  });

  if (!selected || typeof selected !== "string") return null;

  const path = selected as string;
  const name = path.split(/[/\\]/).pop() ?? path;
  const dir = path.slice(0, path.length - name.length).replace(/[/\\]$/, "");

  return { path, name, dir };
}

// Pick an image via native Tauri dialog — returns path and File-like info
export async function pickImageViaDialog(): Promise<{ path: string; name: string; dir: string } | null> {
  const selected = await open({
    multiple: false,
    filters: [
      {
        name: "Images",
        extensions: ["png", "jpg", "jpeg", "gif", "webp", "bmp"],
      },
    ],
  });

  if (!selected || typeof selected !== "string") return null;

  const path = selected as string;
  const name = path.split(/[/\\]/).pop() ?? path;
  const dir = path.slice(0, path.length - name.length).replace(/[/\\]$/, "");

  return { path, name, dir };
}

// Pick multiple documents via native dialog
export async function pickMultipleDocumentsViaDialog(): Promise<string[]> {
  const selected = await open({
    multiple: true,
    filters: [
      {
        name: "Documents",
        extensions: ["txt", "pdf", "docx"],
      },
    ],
  });
  if (!selected) return [];
  if (Array.isArray(selected)) return selected as string[];
  if (typeof selected === "string") return [selected as string];
  return [];
}

// Pick a directory via native dialog
export async function pickDirectoryViaDialog(): Promise<string | null> {
  const selected = await open({
    multiple: false,
    directory: true,
  });
  if (!selected || typeof selected !== "string") return null;
  return selected as string;
}

// List supported document files in a directory (non-recursive, excludes hidden)
export async function listSupportedFiles(dir: string): Promise<string[]> {
  const files = await invoke<string[]>("list_supported_files", { dir });
  return files;
}

// Read a file from disk via path and create a File object for FormData
// For Tauri, we need to read bytes via fs plugin and construct File
export async function fileFromPath(path: string): Promise<File> {
  const bytes = await readFile(path);
  const name = path.split(/[/\\]/).pop() ?? "document";
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const mimeMap: Record<string, string> = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    bmp: "image/bmp",
    pdf: "application/pdf",
    txt: "text/plain",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  };
  const mime = mimeMap[ext] ?? "";
  const blob = new Blob([bytes as unknown as BlobPart], { type: mime });
  return new File([blob], name, { type: mime });
}

// Pick a voice reference via native Tauri dialog — returns path and File-like info
export async function pickWavViaDialog(): Promise<{ path: string; name: string; dir: string } | null> {
  const selected = await open({
    multiple: false,
    filters: [
      {
        name: "Audio",
        extensions: ["wav", "mp3"],
      },
    ],
  });

  if (!selected || typeof selected !== "string") return null;

  const path = selected as string;
  const name = path.split(/[/\\]/).pop() ?? path;
  const dir = path.slice(0, path.length - name.length).replace(/[/\\]$/, "");

  return { path, name, dir };
}

// Read a voice reference (.wav/.mp3) from disk via path and create a File object for FormData
export async function wavFileFromPath(path: string): Promise<File> {
  const bytes = await readFile(path);
  const name = path.split(/[/\\]/).pop() ?? "reference.wav";
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const mime = ext === "mp3" ? "audio/mpeg" : "audio/wav";
  const blob = new Blob([bytes as unknown as BlobPart], { type: mime });
  return new File([blob], name, { type: mime });
}

// Get existing files CSV for the LLM (automatic per directory + extension)
// Uses the Rust command get_existing_files
export async function getExistingFilesCsv(dir: string, extension: string): Promise<string> {
  try {
    const ext = extension.startsWith(".") ? extension.slice(1) : extension;
    const files = await invoke<string[]>("get_existing_files", { dir, extension: ext });
    return files.join(",");
  } catch {
    return "";
  }
}

// Invoke the Rust rename_file command
export async function renameFile(oldPath: string, newName: string): Promise<string> {
  const newPath = await invoke<string>("rename_file", { oldPath, newName });
  return newPath;
}

// Get existing categories CSV for the LLM (automatic per directory)
export async function getExistingCategoriesCsv(dir: string): Promise<string> {
  try {
    const cats = await invoke<string[]>("get_existing_categories", { dir });
    return cats.join(",");
  } catch {
    return "";
  }
}

// Invoke the Rust move_to_category command
export async function categorizeFile(oldPath: string, category: string): Promise<string> {
  const newPath = await invoke<string>("move_to_category", { oldPath, category });
  return newPath;
}
