//Interface for signing in
export interface LoginCredentials {
    username: string
    password: string
}

//Interface for password and email validation
export interface ValidationErrorState {
  emailVal: string;
  passwordVal: string;
  passwordConfirmVal: string;
}


//doc store interface for testing retrieval
export interface KnowledgeBaseTestRetrieval {
  id: number;
  name: string;
  description: string;
}

//System notification types
type NotifVariants = "default" | "destructive"

export type NotifOptions = {
  title?: string
  description?: string
  variant?: NotifVariants
  action?: React.ReactNode
}


//Interface for sign out button props
export interface SignoutButtonProps {
  onClick: () => void;
}