export interface ProcessingTask {
  id: number;
  status: string;
  error_message: string | null;
}


export interface DocumentInterface {
  id: number;
  documentName: string;
  file_path: string;
  file_size: number;
  content_type: string;
  knowledge_base_id?: number; // Optional since document-list doesn't have it
  createTime: string;
  updated_at?: string; // Optional since document-list doesn't have it
  processing_tasks: ProcessingTask[]; // More specific than any[]
}


export interface KnowledgeBaseInterface {
  id: number;
  name: string;
  description: string;
  documents: DocumentInterface[];
  created_at: string;
}

export interface DocumentListComponentProps {
    KB_ID: number;
}

//Interfaces for uploading documents
export interface DocumentUploadProps {
  knowledgeBaseId: number;
  onComplete?: () => void;
}

export interface FileStatusInterface {
  file: File;
  status:
    | "pending"
    | "uploading"
    | "uploaded"
    | "processing"
    | "completed"
    | "error";
  uploadId?: number;
  documentId?: number;
  tempPath?: string;
  error?: string;
}

export interface FileUploadResultInterface {
  upload_id?: number;
  document_id?: number;
  file_name: string;
  status: "exists" | "pending";
  message?: string;
  skip_processing: boolean;
  temp_path?: string;
}


export interface UploadTaskResponseInterface {
  tasks: Array<{
    upload_id: number;
    task_id: number;
  }>;
}

export interface UploadJobStatusInterface {
  document_id: number;
  status: "pending" | "processing" | "completed" | "failed";
  error_message?: string;
}

export interface UploadTaskStatusDictInterface {
  [key: number]: UploadJobStatusInterface;
}

export interface UploadTaskStatusResponseInterface {
  [key: string]: UploadJobStatusInterface;
}


//interfaces for listing out the documents from a doc store
export interface KB_DocInterface {
  id: number;
  documentName: string;
  file_path: string;
  file_size: number;
  content_type: string;
  createTime: string;
  processStatus: string;
  processing_tasks: Array<{
    id: number;
    status: string;
    error_message: string | null;
  }>;
}

export interface KB_DocListPropsInterface {
  KB_ID: number;
}