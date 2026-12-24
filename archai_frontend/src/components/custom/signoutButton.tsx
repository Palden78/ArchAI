"use client";

import { UserMinusIcon } from '@heroicons/react/24/solid';
import { SignoutButtonProps } from '@/types/global';

const SignoutButton = ({ onClick }: SignoutButtonProps) => {
  return (
    <button
        onClick={onClick}
        className="flex border border-border items-center rounded-lg px-4 py-2 text-sm font-medium text-destructive hover:bg-destructive/10"
      >
        <UserMinusIcon className="mr-3 h-4 w-4" />
        Sign out
      </button>
  )
}

export default SignoutButton