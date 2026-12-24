"use client";

import { useEffect, useRef, useState } from "react";
import { FileIcon, defaultStyles } from "react-file-icon";
import UserWorkspaceLayout from "@/pageLayout/workspaceLayout";
import { useNotif } from "@/hooks/useNotif";
import { ActionButton } from "@/components/custom/customButton";
import { XMarkIcon, ArrowUpTrayIcon } from "@heroicons/react/24/solid";
import { useSidebarStore } from "../../../../zusStores/useSidebarStore";
import { UploadProgress } from "@/components/custom/uploadProgress";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:23330";

function isZipFile(file: File) {
  return file.type === "application/zip" || file.name.toLowerCase().endsWith(".zip");
}

export default function BucketUploadPage() {
  const { toast } = useNotif();
  const openSidebar = useSidebarStore((s) => s.openSidebar);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [currentFileIndex, setCurrentFileIndex] = useState(0);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadedBytes, setUploadedBytes] = useState(0);
  const [totalBytes, setTotalBytes] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    openSidebar();
  }, [openSidebar]);

  const resetUploadState = () => {
    setSelectedFiles([]);
    setCurrentFileIndex(0);
    setUploadProgress(0);
    setUploadedBytes(0);
    setTotalBytes(0);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const addFiles = (incoming: FileList | File[]) => {
    const files = Array.from(incoming);
    const valid: File[] = [];
    const invalid: string[] = [];

    for (const file of files) {
      if (!isZipFile(file)) {
        invalid.push(file.name);
      } else if (file.size >= 100 * 1024 * 1024) {
        // handled separately below
      } else {
        valid.push(file);
      }
    }

    const tooLarge: string[] = [];
    for (const file of files) {
      if (file.size >= 100 * 1024 * 1024) tooLarge.push(file.name);
    }

    if (invalid.length > 0) {
      toast({
        title: "Invalid file type",
        description: `Only ZIP files are accepted. Skipped: ${invalid.join(", ")}`,
        variant: "destructive",
      });
    }

    if (tooLarge.length > 0) {
      toast({
        title: "File too large",
        description: `Maximum upload size is 100 MB. Skipped: ${tooLarge.join(", ")}`,
        variant: "destructive",
      });
    }

    if (valid.length > 0) {
      setSelectedFiles((prev) => {
        const existingNames = new Set(prev.map((f) => f.name));
        const deduped = valid.filter((f) => !existingNames.has(f.name));
        return [...prev, ...deduped];
      });
      setUploadProgress(0);
    }

    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) addFiles(e.target.files);
  };

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const uploadOneFile = (file: File, token: string): Promise<any> =>
    new Promise((resolve, reject) => {
      const formData = new FormData();
      formData.append("file", file);

      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${API_BASE_URL}/bucket/upload`);

      if (token) {
        xhr.setRequestHeader("Authorization", `Bearer ${token}`);
      }

      xhr.upload.onprogress = (event) => {
        if (!event.lengthComputable) return;
        setUploadProgress(Math.round((event.loaded / event.total) * 100));
        setUploadedBytes(event.loaded);
        setTotalBytes(event.total);
      };

      xhr.onload = () => {
        const responseText = xhr.responseText || "";
        let parsed: any = null;
        try {
          parsed = responseText ? JSON.parse(responseText) : null;
        } catch {
          parsed = null;
        }

        if (xhr.status >= 200 && xhr.status < 300) {
          setUploadProgress(100);
          resolve(parsed);
          return;
        }

        const detail = parsed?.detail;
        const message =
          parsed?.message ||
          detail?.message ||
          (typeof detail === "string" ? detail : null) ||
          "Upload failed";
        reject(new Error(message));
      };

      xhr.onerror = () => reject(new Error("Network error during upload"));
      xhr.send(formData);
    });

  const handleUpload = async () => {
    if (selectedFiles.length === 0 || isUploading) return;

    const token = typeof window !== "undefined" ? localStorage.getItem("token") || "" : "";

    setIsUploading(true);
    setCurrentFileIndex(0);
    setUploadProgress(0);
    setUploadedBytes(0);
    setTotalBytes(0);

    const failed: string[] = [];

    for (let i = 0; i < selectedFiles.length; i++) {
      const file = selectedFiles[i];
      setCurrentFileIndex(i);
      setUploadProgress(0);
      setUploadedBytes(0);
      setTotalBytes(file.size);

      try {
        const response = await uploadOneFile(file, token);
        const data = response?.data ?? {};
        const failedPdfs: Array<{ file: string; error: string }> = data.failed_files ?? [];
        const uploadedCount: number = data.uploaded ?? 0;

        if (failedPdfs.length === 0) {
          toast({
            title: `${file.name} — uploaded successfully`,
            description: `${uploadedCount} file${uploadedCount !== 1 ? "s" : ""} uploaded.`,
          });
        } else if (uploadedCount > 0) {
          // Some PDFs uploaded, some rejected
          toast({
            title: `${file.name} — partially uploaded`,
            description:
              `${uploadedCount} file${uploadedCount !== 1 ? "s" : ""} uploaded. ` +
              `${failedPdfs.length} skipped:\n` +
              failedPdfs.map((f) => `• ${f.file}: ${f.error}`).join("\n"),
          });
        } else {
          // All PDFs inside this zip were rejected (e.g. all duplicates)
          toast({
            title: `${file.name} — all files rejected`,
            description: failedPdfs.map((f) => `• ${f.file}: ${f.error}`).join("\n"),
            variant: "destructive",
          });
          failed.push(file.name);
        }
      } catch (error) {
        // Hard failure: HTTP 4xx/5xx or network error
        console.error("Upload error:", error);
        failed.push(file.name);
        toast({
          title: `${file.name} — upload failed`,
          description: error instanceof Error ? error.message : "An unknown error occurred",
          variant: "destructive",
        });
      }
    }

    setIsUploading(false);

    if (failed.length === 0) {
      resetUploadState();
    } else {
      // Keep only the files that failed so the user can retry
      setSelectedFiles((prev) => prev.filter((f) => failed.includes(f.name)));
      setCurrentFileIndex(0);
      setUploadProgress(0);
      setUploadedBytes(0);
      setTotalBytes(0);
    }
  };

  // Drag-and-drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files) addFiles(e.dataTransfer.files);
  };

  const totalFiles = selectedFiles.length;
  const currentFile = selectedFiles[currentFileIndex];

  return (
    <UserWorkspaceLayout>
      <div className="mx-auto max-w-4xl space-y-6 p-1">
        <section className="border bg-card p-6 shadow-sm">
          <div className="space-y-3">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary/80">
              Upload Center
            </p>
            <h1 className="text-3xl font-bold tracking-tight">Upload Files</h1>
            <p className="max-w-2xl text-sm text-muted-foreground">
              Upload one or more ZIP archives containing your PDFs. Storage location is handled automatically by the backend.
            </p>
          </div>
        </section>

        <section className="border bg-card p-6 shadow-sm">
          <h2 className="text-xl font-semibold">Select ZIP Files</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Accepted format: <span className="font-mono">.zip</span> — multiple files supported.
            Maximum <span className="font-medium">100 MB</span> per file due to Cloudflare upload limits.
          </p>

          <div className="mt-4 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 dark:border-amber-800/40 dark:bg-amber-900/20">
            <span className="mt-0.5 text-base">💡</span>
            <p className="text-sm text-amber-800 dark:text-amber-200">
              Each ZIP file name becomes the <span className="font-semibold">collection name</span> for all documents inside.
              Consider naming it after the book or source — e.g. <span className="font-mono text-xs bg-amber-100 dark:bg-amber-800/40 px-1 py-0.5 rounded">Deh_Luran_Survey.zip</span>.
            </p>
          </div>

          {/* Drop zone — always visible so users can keep adding files */}
          <div
            className={`mt-6 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
              isDragging
                ? "border-primary bg-primary/5"
                : "border-primary/40 hover:border-primary/60"
            }`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
          >
            <input
              ref={inputRef}
              type="file"
              id="file-upload"
              className="hidden"
              accept=".zip,application/zip"
              multiple
              onChange={handleFileChange}
            />
            <div className="mb-4 rounded-full bg-primary/10 p-4">
              <ArrowUpTrayIcon className="h-8 w-8 text-primary" />
            </div>
            <p className="mb-1 text-sm font-medium">
              {isDragging ? "Drop ZIP files here" : "Drag & drop ZIP files here"}
            </p>
            <p className="mb-4 text-xs text-muted-foreground">or click to browse</p>
            <ActionButton
              onClick={() => inputRef.current?.click()}
              disabled={isUploading}
            >
              {selectedFiles.length > 0 ? "Add More ZIP Files" : "Choose ZIP Files"}
            </ActionButton>
          </div>

          {/* File list */}
          {selectedFiles.length > 0 && (
            <div className="mt-6 space-y-3 rounded-2xl border bg-background p-5">
              <p className="text-sm font-medium text-muted-foreground">
                {selectedFiles.length} file{selectedFiles.length !== 1 ? "s" : ""} queued
              </p>

              <div className="space-y-2">
                {selectedFiles.map((file, index) => (
                  <div
                    key={`${file.name}-${file.size}`}
                    className="flex items-center justify-between gap-4 rounded-xl border px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-8 w-8 shrink-0">
                        <FileIcon
                          extension={file.name.split(".").pop()}
                          {...defaultStyles[
                            file.name.split(".").pop() as keyof typeof defaultStyles
                          ]}
                        />
                      </div>
                      <div>
                        <p className="text-sm font-medium leading-tight">{file.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {(file.size / 1024 / 1024).toFixed(2)} MB
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => removeFile(index)}
                      disabled={isUploading}
                      className="rounded-md p-1.5 text-red-500 transition hover:bg-red-50 hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                      aria-label={`Remove ${file.name}`}
                    >
                      <XMarkIcon className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Progress bar — shown when uploading */}
              {isUploading && currentFile && (
                <div className="mt-4 space-y-2 rounded-xl border bg-muted/30 px-4 py-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">
                      Uploading {currentFileIndex + 1} of {totalFiles}:{" "}
                      <span className="font-medium text-foreground">{currentFile.name}</span>
                    </span>
                    <span className="font-medium tabular-nums">
                      {(uploadedBytes / 1024 / 1024).toFixed(1)} /{" "}
                      {(totalBytes / 1024 / 1024).toFixed(1)} MB &nbsp;({uploadProgress}%)
                    </span>
                  </div>
                  <UploadProgress progress={uploadProgress} />
                </div>
              )}

              <div className="flex flex-wrap gap-3 pt-1">
                <ActionButton
                  onClick={handleUpload}
                  disabled={isUploading}
                >
                  {isUploading
                    ? `Uploading ${currentFileIndex + 1} / ${totalFiles}…`
                    : `Upload ${selectedFiles.length} File${selectedFiles.length !== 1 ? "s" : ""}`}
                </ActionButton>
                <ActionButton
                  intent="outlined"
                  onClick={resetUploadState}
                  disabled={isUploading}
                >
                  Clear All
                </ActionButton>
              </div>
            </div>
          )}
        </section>
      </div>
    </UserWorkspaceLayout>
  );
}
