import type { ApplicationInput } from "@/lib/validation";

type FileKind = "cv" | "cover_letter";

/** A newly chosen file, an instruction to remove the stored one, or no change. */
export type FileSelection = File | "remove" | undefined;

export interface SaveApplicationDeps {
  create: (input: ApplicationInput) => Promise<{ id: string }>;
  update: (id: string, input: Partial<ApplicationInput>) => Promise<void>;
  copyLibraryCv: (cvId: string, appId: string) => Promise<string>;
  uploadFile: (appId: string, kind: FileKind, file: File) => Promise<string>;
  removeFile: (appId: string, kind: FileKind) => Promise<void>;
}

export interface SaveApplicationRequest {
  /** Set when changing an existing application. */
  editingId?: string;
  input: ApplicationInput;
  files: { cvFile: FileSelection; coverLetterFile: FileSelection };
  /** A library CV to attach. It takes precedence over an uploaded CV. */
  libraryCvId?: string;
}

async function attachFiles(
  appId: string,
  { editingId, files, libraryCvId }: SaveApplicationRequest,
  deps: SaveApplicationDeps,
) {
  const paths: Pick<ApplicationInput, "cvFilePath" | "coverLetterFilePath"> = {};

  if (libraryCvId) {
    paths.cvFilePath = await deps.copyLibraryCv(libraryCvId, appId);
  }

  const slots = [
    ["cv", "cvFilePath", libraryCvId ? undefined : files.cvFile],
    ["cover_letter", "coverLetterFilePath", files.coverLetterFile],
  ] as const;

  for (const [kind, pathKey, selection] of slots) {
    if (selection instanceof File) {
      paths[pathKey] = await deps.uploadFile(appId, kind, selection);
    } else if (selection === "remove" && editingId) {
      // A file that is already gone is fine.
      await deps.removeFile(appId, kind).catch(() => {});
      paths[pathKey] = null;
    }
  }

  if (Object.keys(paths).length > 0) {
    await deps.update(appId, paths);
  }
}

/**
 * Saves an application and its files. Throws when saving can safely be retried.
 * A new application whose files fail already exists, so retrying would duplicate
 * it: that case resolves with `filesFailed`.
 */
export async function saveApplication(
  request: SaveApplicationRequest,
  deps: SaveApplicationDeps,
): Promise<{ filesFailed: boolean }> {
  const { editingId, input } = request;

  if (editingId) {
    await deps.update(editingId, input);
    await attachFiles(editingId, request, deps);
    return { filesFailed: false };
  }

  const { id } = await deps.create(input);
  try {
    await attachFiles(id, request, deps);
  } catch {
    return { filesFailed: true };
  }
  return { filesFailed: false };
}
