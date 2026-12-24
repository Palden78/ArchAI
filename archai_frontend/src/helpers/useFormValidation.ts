
import { useState, useCallback } from 'react';
import { ValidationErrorState } from '@/types/global';

export const useFormValidation = () => {
  const [validationErrors, setValidationErrors] = useState<ValidationErrorState>({
    emailVal: "",
    passwordVal: "",
    passwordConfirmVal: "",
  });

  const validatePassword = useCallback((password: string) => {
    if (password.length < 8) {
      setValidationErrors(prev => ({
        ...prev,
        passwordVal: "Password must be at least 8 characters long",
      }));
      return false;
    }
    if (!/[A-Z]/.test(password)) {
      setValidationErrors(prev => ({
        ...prev,
        passwordVal: "Password must contain at least one uppercase letter",
      }));
      return false;
    }
    if (!/[a-z]/.test(password)) {
      setValidationErrors(prev => ({
        ...prev,
        passwordVal: "Password must contain at least one lowercase letter",
      }));
      return false;
    }
    if (!/[0-9]/.test(password)) {
      setValidationErrors(prev => ({
        ...prev,
        passwordVal: "Password must contain at least one number",
      }));
      return false;
    }
    setValidationErrors(prev => ({ ...prev, passwordVal: "" }));
    return true;
  }, []);

  const validateEmail = useCallback((email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setValidationErrors(prev => ({
        ...prev,
        emailVal: "Please enter a valid email address",
      }));
      return false;
    }
    setValidationErrors(prev => ({ ...prev, emailVal: "" }));
    return true;
  }, []);

  const validateConfirmPassword = useCallback((password: string, confirmPassword: string) => {
    if (password !== confirmPassword) {
      setValidationErrors(prev => ({
        ...prev,
        passwordConfirmVal: "Passwords do not match",
      }));
      return false;
    }
    setValidationErrors(prev => ({ ...prev, passwordConfirmVal: "" }));
    return true;
  }, []);

  const clearAllErrors = useCallback(() => {
    setValidationErrors({
      emailVal: "",
      passwordVal: "",
      passwordConfirmVal: "",
    });
  }, []);

  return {
    validationErrors,
    setValidationErrors,
    validatePassword,
    validateEmail,
    validateConfirmPassword,
    clearAllErrors,
  };
};