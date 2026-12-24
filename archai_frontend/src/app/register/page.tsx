"use client";

import Link from "next/link";
import { ApiError } from "@/helpers/unifiedAPI";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useFormValidation } from "@/helpers/useFormValidation";

import { apiService } from "@/helpers/apiService";

import { hashPassword } from "@/helpers/passwordHash";

// username
// userEmail
// userPassword


export default function RegistrationPage() {
  const router = useRouter();
  
  const [errMsg, setErrMsg] = useState("");

  const { 
    validationErrors, 
    validatePassword, 
    validateEmail, 
    validateConfirmPassword, 
    clearAllErrors 
  } = useFormValidation();

  const submitRegForm = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrMsg("");
    clearAllErrors();

    //Get form data
    const formData = new FormData(e.currentTarget);
    const invitationCode = formData.get("invitationCode") as string;
    const username = formData.get("username") as string;
    const userEmail = formData.get("userEmail") as string;
    const userPassword = formData.get("userPassword") as string;
    const confirmPassword = formData.get("confirmPassword") as string;

    // Validate email and password
    const isEmailValid = validateEmail(userEmail);
    const isPasswordValid = validatePassword(userPassword);
    const isConfirmPasswordValid = validateConfirmPassword(userPassword, confirmPassword);

  
    if (!isEmailValid || !isPasswordValid || !isConfirmPasswordValid) {
      return;
    }




    try {

      const hashedPassword = await hashPassword(userPassword)

      //For debugging purposes, will be removed finally
      console.log("Sending registration data:", {
        invitationCode,
        username,
        userEmail,
        userPassword: hashedPassword
      });


      await apiService.auth.register({
        invitationCode,
        username,
        userPassword: hashedPassword,
        userEmail,
      })



      router.push("/signin");
    } catch (err) {
      if (err instanceof ApiError) {
        setErrMsg(err.message);
      } else {
        setErrMsg("Registration failed");
      }
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center p-4">
        <div
          className="absolute inset-0 bg-cover bg-center z-0 bg-no-repeat"
          style={{ backgroundImage: "url('/RegisterPage.png')" }}
        />
        {/* Dim overlay */}
        <div className="absolute inset-0 bg-black opacity-50 z-0" />
        
        <div className="relative z-10 w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-xl p-8 space-y-6 border border-gray-100">
          <div className="text-center">
            <h1 className="text-3xl font-bold text-gray-900">
              Create Your Account
            </h1>
            <p className="mt-2 text-sm text-gray-600">
              Join the APSAP RAG Chatbot platform
            </p>
          </div>

          <form className="space-y-6" onSubmit={submitRegForm}>
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="invitationCode"
                  className="block text-sm font-medium text-gray-700 mb-1"
                >
                  Invitation Code
                </label>
                <input
                  id="invitationCode"
                  name="invitationCode"
                  type="text"
                  required
                  className="mt-1 block w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors"
                  placeholder="Enter your invitation code"
                />
              </div>

              <div>
                <label
                  htmlFor="username"
                  className="block text-sm font-medium text-gray-700 mb-1"
                >
                  Username
                </label>
                <input
                  id="username"
                  name="username"
                  type="text"
                  required
                  className="mt-1 block w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors"
                  placeholder="Enter your username"
                />
              </div>

              <div>
                <label
                  htmlFor="userEmail"
                  className="block text-sm font-medium text-gray-700 mb-1"
                >
                  Email
                </label>
                <input
                  id="userEmail"
                  name="userEmail"
                  type="email"
                  required
                  className={`mt-1 block w-full px-4 py-3 rounded-lg border ${
                    validationErrors.emailVal
                      ? "border-red-300 focus:ring-red-500 focus:border-red-500"
                      : "border-gray-300 focus:ring-primary/50 focus:border-primary"
                  } transition-colors`}
                  placeholder="Enter your email"
                  onChange={(e) => validateEmail(e.target.value)}
                />
                {validationErrors.emailVal && (
                  <p className="mt-1 text-sm text-red-600">
                    {validationErrors.emailVal}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="userPassword"
                  className="block text-sm font-medium text-gray-700 mb-1"
                >
                  Password
                </label>
                <input
                  id="userPassword"
                  name="userPassword"
                  type="password"
                  required
                  className={`mt-1 block w-full px-4 py-3 rounded-lg border ${
                    validationErrors.passwordVal
                      ? "border-red-300 focus:ring-red-500 focus:border-red-500"
                      : "border-gray-300 focus:ring-primary/50 focus:border-primary"
                  } transition-colors`}
                  placeholder="Create a password"
                  onChange={(e) => validatePassword(e.target.value)}
                />
                {validationErrors.passwordVal && (
                  <p className="mt-1 text-sm text-red-600">
                    {validationErrors.passwordVal}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="confirmPassword"
                  className="block text-sm font-medium text-gray-700 mb-1"
                >
                  Confirm Password
                </label>
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  required
                  className={`mt-1 block w-full px-4 py-3 rounded-lg border ${
                    validationErrors.passwordConfirmVal
                      ? "border-red-300 focus:ring-red-500 focus:border-red-500"
                      : "border-gray-300 focus:ring-primary/50 focus:border-primary"
                  } transition-colors`}
                  placeholder="Confirm your password"
                />
                {validationErrors.passwordConfirmVal && (
                  <p className="mt-1 text-sm text-red-600">
                    {validationErrors.passwordConfirmVal}
                  </p>
                )}
              </div>
            </div>

            {errMsg && (
              <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm border border-red-100">
                {errMsg}
              </div>
            )}

            <button
              type="submit"
              className="w-full flex justify-center py-3 px-4 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-gradient-to-r from-primary to-primary/90 hover:from-primary/90 hover:to-primary/80 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary/50 transition-all duration-200"
            >
              Create Account
            </button>
          </form>

          <div className="text-center pt-4 border-t border-gray-100">
            <Link
              href="/signin"
              className="text-sm font-medium text-primary hover:text-primary/80 transition-colors"
            >
              Already have an account? Please sign in !
            </Link>
          </div>
        </div>
        
        <div className="mt-6 text-center text-xs text-gray-500">
          <p>© 2026 APSAP.</p>
        </div>
      </div>
    </div>
  );
}
